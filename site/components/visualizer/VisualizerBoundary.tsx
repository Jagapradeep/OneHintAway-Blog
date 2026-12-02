"use client";

import { Component, type ReactNode } from "react";
import styles from "./visualizer.module.css";

// A pattern that throws while drawing (a bad input slipping past validate, a view bug) takes
// down only the player, not the post around it: the reader still has the slides, the text
// and the code. React needs a class component for this.
export class VisualizerBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error(error);
  }

  render() {
    if (this.state.failed) {
      return (
        <div className={styles.loading} role="alert">
          The visualizer stopped. Reload the page to try again.
        </div>
      );
    }
    return this.props.children;
  }
}
