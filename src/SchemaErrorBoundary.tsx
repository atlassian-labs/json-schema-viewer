import React from 'react';
import { Link } from 'react-router-dom';

type State = { failed: boolean };

export class SchemaErrorBoundary extends React.Component<React.PropsWithChildren, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State { return { failed: true }; }

  render() {
    if (this.state.failed) {
      return <div role="alert"><h2>This schema could not be displayed.</h2><p>The schema may be malformed or too complex.</p><Link to="/start">Load another schema</Link></div>;
    }
    return this.props.children;
  }
}
