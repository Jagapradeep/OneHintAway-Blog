"""A second, literal listener for voice takes: NeMo's Conformer-CTC (medium, English; licence CC-BY-4.0 / Apache-2.0),
run with onnxruntime on the processor. Model files: the sherpa-onnx release on GitHub (see MODEL_URL).

Why a second listener (29 November 2026): Whisper is a language model as much as an ear. It wrote "Thanks for
watching." for a take that said "Thats for watching" (its training data is full of that phrase), and it ignored a
hiss before "add one". A CTC model decides every 40 ms frame on the sound alone, with no sentence-level guessing.

How it judges: it does not ask "what did you hear?" (any recogniser misspells names and confuses map/nap). It asks
"how much worse does the script fit this sound than the best fit?" For every frame, the best fit is the most likely
symbol; the script's fit is the most likely way to spell the script (any split of its words into the model's word
pieces, with silences anywhere between). The difference, in nats, is counted per word and per gap between words:
  - a word said wrongly ("thats" for "thanks") costs a lot inside that word,
  - an extra sound ("letter, [ss] add one") costs a lot inside the gap where the script has nothing,
  - a sound that is merely unclear or a name the model does not know costs little, because the script stays a good fit.
"""
import functools
import numpy as np
from pathlib import Path

HERE = Path(__file__).resolve().parent
MODEL_DIR = HERE / "models" / "sherpa-onnx-nemo-ctc-en-conformer-medium"
MODEL_URL = "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-nemo-ctc-en-conformer-medium.tar.bz2"
SR16 = 16000
FRAME = 0.04                     # one output frame (10 ms features, subsampled 4x)


class ListenerMissing(RuntimeError):
    pass


@functools.lru_cache(maxsize=1)
def _model():
    import onnxruntime as ort
    f = MODEL_DIR / "model.int8.onnx"
    if not f.exists():
        raise ListenerMissing(f"{f} is missing (download {MODEL_URL} and unpack it into youtube/engine/models)")
    so = ort.SessionOptions(); so.intra_op_num_threads = 1; so.inter_op_num_threads = 1   # same numbers on every machine
    sess = ort.InferenceSession(str(f), so, providers=["CPUExecutionProvider"])
    toks = {}
    for line in (MODEL_DIR / "tokens.txt").read_text(encoding="utf-8").splitlines():
        s, i = line.rsplit(" ", 1); toks[int(i)] = s
    return sess, toks


def available():
    try:
        _model(); return True
    except Exception:
        return False


def _feats(a16):
    import kaldi_native_fbank as knf
    o = knf.FbankOptions(); o.frame_opts.dither = 0; o.frame_opts.snip_edges = False
    o.frame_opts.samp_freq = SR16; o.mel_opts.num_bins = 80
    fb = knf.OnlineFbank(o); fb.accept_waveform(SR16, (np.asarray(a16, np.float32) * 32768).tolist()); fb.input_finished()
    x = np.stack([fb.get_frame(i) for i in range(fb.num_frames_ready)]).astype(np.float32)
    return (x - x.mean(axis=0, keepdims=True)) / (x.std(axis=0, keepdims=True) + 1e-5)


def logprobs(a, sr):
    """(frames, 1025) log probabilities; the last symbol is the blank."""
    from scipy.signal import resample_poly
    from math import gcd
    a = np.asarray(a, np.float64)
    if sr != SR16:
        g = gcd(SR16, sr); a = resample_poly(a, SR16 // g, sr // g)
    a = np.concatenate([np.zeros(int(0.1 * SR16)), a, np.zeros(int(0.1 * SR16))])   # room for the first and last sound
    sess, _ = _model()
    x = _feats(a.astype(np.float32))[None].transpose(0, 2, 1)
    lp = sess.run(None, {sess.get_inputs()[0].name: x, sess.get_inputs()[1].name: np.array([x.shape[2]], np.int64)})[0][0]
    return lp.astype(np.float64)


def greedy(lp):
    """What the listener itself hears (for messages only; the judgement is `score`)."""
    _, toks = _model(); blank = lp.shape[1] - 1; out, prev = [], -1
    for k in lp.argmax(axis=1):
        if k != prev and k != blank:
            out.append(toks[int(k)])
        prev = k
    return "".join(out).replace("▁", " ").strip()


def _arcs(words):
    """Every way to spell the words with the model's pieces: arcs over the characters of '▁w1▁w2...'."""
    _, toks = _model()
    vocab = {}
    for i, s in toks.items():
        if s not in ("<unk>", "<blk>"):
            vocab.setdefault(s, i)
    S = "".join("▁" + w for w in words)
    longest = max(len(s) for s in vocab)
    arcs = [(i, j, vocab[S[i:j]]) for i in range(len(S)) for j in range(i + 1, min(len(S), i + longest) + 1) if S[i:j] in vocab]
    word_of = np.zeros(len(S) + 1, int); w = -1                # node -> word it lies in; word starts are gaps
    starts = set()
    for k, ch in enumerate(S):
        if ch == "▁":
            w += 1; starts.add(k)
        word_of[k] = w
    word_of[len(S)] = len(words) - 1
    return S, arcs, word_of, starts


def score(lp, words):
    """How much worse the script fits than the best fit, per word and per gap (in nats).
    Returns {"words": [cost per word], "gaps": [cost before word 0, between words..., after the last], "total"}."""
    words = [w for w in words if w]
    T, V = lp.shape; blank = V - 1
    if not words:
        d = lp.max(axis=1) - lp[:, blank]
        return {"words": [], "gaps": [float(d.sum())], "total": float(d.sum())}
    S, arcs, word_of, starts = _arcs(words)
    N = len(S); A = len(arcs)
    a_s = np.array([x[0] for x in arcs]); a_e = np.array([x[1] for x in arcs]); a_t = np.array([x[2] for x in arcs])
    NEG = -1e18
    B = np.full(N + 1, NEG); Ac = np.full(A, NEG)
    B[0] = lp[0, blank]; Ac[a_s == 0] = lp[0, a_t[a_s == 0]]
    bpB = np.zeros((T, N + 1), np.int32)     # -1 stay, else arc index it came from
    bpA = np.zeros((T, A), np.int32)         # -1 stay, -2 from the blank at its start, else arc index
    bpB[0] = -1; bpA[0] = -2
    for t in range(1, T):
        # best arc ending at each node (and which)
        endbest = np.full(N + 1, NEG); endarg = np.full(N + 1, -1)
        np.maximum.at(endbest, a_e, Ac)
        top = np.flatnonzero(Ac >= endbest[a_e]); endarg[a_e[top]] = top
        nb_from_arc = endbest > B
        nB = np.where(nb_from_arc, endbest, B) + lp[t, blank]
        bpB[t] = np.where(nb_from_arc, endarg, -1)
        cand_stay, cand_b, cand_arc = Ac, B[a_s], endbest[a_s]
        best = np.maximum(cand_stay, np.maximum(cand_b, cand_arc))
        bpA[t] = np.where(best == cand_stay, -1, np.where(best == cand_b, -2, endarg[a_s]))
        nA = best + lp[t, a_t]
        B, Ac = nB, nA
    # end: blank after the last character, or inside an arc that ends there
    fin = [(B[N], ("B", N))] + [(Ac[k], ("A", k)) for k in np.flatnonzero(a_e == N)]
    _, st = max(fin, key=lambda x: x[0])
    path = []                                     # (kind, index) per frame, backwards
    for t in range(T - 1, -1, -1):
        path.append(st)
        kind, i = st
        if t == 0:
            break
        if kind == "B":
            p = bpB[t, i]; st = ("B", i) if p == -1 else ("A", int(p))
        else:
            p = bpA[t, i]; st = ("A", i) if p == -1 else (("B", int(a_s[i])) if p == -2 else ("A", int(p)))
    path.reverse()
    best = lp.max(axis=1)
    cost_w = np.zeros(len(words)); cost_g = np.zeros(len(words) + 1)
    owner = []                                     # per frame: ("w", word) or ("g", gap)
    for t, (kind, i) in enumerate(path):
        d = best[t] - (lp[t, blank] if kind == "B" else lp[t, a_t[i]])
        if kind == "A":
            o = ("w", int(word_of[a_s[i]]))
        elif i == N:
            o = ("g", len(words))
        elif i in starts:                          # blank before a word: the gap in front of it
            o = ("g", int(word_of[i]))
        else:
            o = ("w", int(word_of[i]))
        (cost_w if o[0] == "w" else cost_g)[o[1]] += d; owner.append(o)
    pad = 0.1 / FRAME                              # logprobs() adds 0.1 s of silence in front
    span_w = [[None, None] for _ in words]; span_g = [[None, None] for _ in range(len(words) + 1)]
    for t, (k, j) in enumerate(owner):
        sp = (span_w if k == "w" else span_g)[j]
        sp[0] = t if sp[0] is None else sp[0]; sp[1] = t
    heard = lambda sp: greedy(lp[max(0, sp[0] - 1): sp[1] + 2]) if sp[0] is not None else ""
    times = lambda sp: (round((sp[0] - pad) * FRAME, 2), round((sp[1] + 1 - pad) * FRAME, 2)) if sp[0] is not None else None
    return {"words": [round(float(x), 2) for x in cost_w], "gaps": [round(float(x), 2) for x in cost_g],
            "total": round(float(cost_w.sum() + cost_g.sum()), 2),
            "heard_words": [heard(sp) for sp in span_w], "heard_gaps": [greedy(lp[sp[0]: sp[1] + 1]) if sp[0] is not None else "" for sp in span_g],
            "times": [times(sp) for sp in span_w], "gap_times": [times(sp) for sp in span_g]}


def words_of(text, spell_number=None):
    """The script's spoken words as the listener spells them: lower case, apostrophes kept (its pieces have them),
    numbers as words (spell_number: the engine's own, so "1" is "one" exactly as the voice was told)."""
    import re
    out = []
    for tok in text.lower().replace("’", "'").split():
        if re.search(r"\d", tok) and spell_number:
            out += spell_number(tok)
        else:
            out += re.findall(r"[a-z]+(?:'[a-z]+)*", tok)
    return out
