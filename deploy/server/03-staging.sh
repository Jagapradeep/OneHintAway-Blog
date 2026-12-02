#!/bin/bash
# Prepares staging on the production server: the fenced namespace (deploy/server/staging.yaml),
# staging's own secrets, and a kubeconfig for the Staging workflow. Safe to run again: existing
# secrets are kept. Run from the repository root on the laptop (Git Bash):
#   scp deploy/server/staging.yaml root@<server>:/root/staging.yaml
#   ssh root@<server> 'bash -s' < deploy/server/03-staging.sh
set -euo pipefail

MANIFEST=${MANIFEST:-/root/staging.yaml}
[ -f "$MANIFEST" ] || { echo "missing $MANIFEST (copy deploy/server/staging.yaml there first)"; exit 1; }
PUBLIC_IP=$(curl -fsS -4 https://ifconfig.me || hostname -I | awk '{print $1}')
K="k3s kubectl"

$K apply -f "$MANIFEST" >/dev/null

# Staging gets its own random values: a leak from staging never opens production. The two keys
# that belong to outside services (Resend, Turnstile) are shared with production when present.
ENVF=/root/onehintaway-staging.env
if [ ! -f "$ENVF" ]; then
  umask 077
  cat > "$ENVF" <<EOF
POSTGRES_PASSWORD=$(openssl rand -hex 24)
VISITOR_SALT=$(openssl rand -hex 32)
ADMIN_TOKEN=$(openssl rand -hex 32)
UMAMI_DB_PASSWORD=$(openssl rand -hex 24)
UMAMI_APP_SECRET=$(openssl rand -hex 32)
EOF
  grep -E '^(RESEND_API_KEY|TURNSTILE_SECRET_KEY)=' /root/onehintaway.env >> "$ENVF" 2>/dev/null || true
fi
$K -n onehintaway-staging create secret generic onehintaway-secrets \
  --from-env-file="$ENVF" --dry-run=client -o yaml | $K apply -f - >/dev/null

# A kubeconfig for the deployer-staging account (GitHub secret KUBE_CONFIG_STAGING).
until $K -n onehintaway-staging get secret deployer-staging-token -o jsonpath='{.data.token}' 2>/dev/null | grep -q .; do sleep 1; done
TOKEN=$($K -n onehintaway-staging get secret deployer-staging-token -o jsonpath='{.data.token}' | base64 -d)
CA=$($K -n onehintaway-staging get secret deployer-staging-token -o jsonpath='{.data.ca\.crt}')
KCF=/root/onehintaway-staging-deployer.yaml
umask 077
cat > "$KCF" <<EOF
apiVersion: v1
kind: Config
clusters:
  - name: onehintaway
    cluster:
      server: https://$PUBLIC_IP:6443
      certificate-authority-data: $CA
users:
  - name: deployer-staging
    user:
      token: $TOKEN
contexts:
  - name: staging
    context: { cluster: onehintaway, user: deployer-staging, namespace: onehintaway-staging }
current-context: staging
EOF

echo "--- result"
$K -n onehintaway-staging get resourcequota,limitrange --no-headers
echo "secrets file: $ENVF ($(wc -l < "$ENVF") values, not shown)"
echo "CI kubeconfig: $KCF (not shown; goes into GitHub secret KUBE_CONFIG_STAGING)"
