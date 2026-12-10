import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Markdown } from '../markdown';

describe('markdown renderer', () => {
  test('safely displays HTML but protects against XSS', async () => {
    render(
      <Markdown
        source={`
# Hello world
<p title="para">This is some safe text!</p>
<img title="xssimg" src="test.png" onerror="alert('XSS');">
<script title="xss">alert("XSS")</script>
<style title="xsscss">* { display: none; }</style>
`}
      />
    );

    // It renders markdown
    expect(screen.getByText('Hello world')).toBeTruthy();
    // and paragraphs
    expect(screen.getByTitle('para')).toHaveTextContent('This is some safe text!');
    // remote resources are not rendered, so descriptions cannot beacon on page load
    expect(screen.queryByTitle('xssimg')).toBeNull();
    // and blocks script and style tags outright
    expect(screen.queryByTitle('xss')).toBeNull();
    expect(screen.queryByTitle('xsscss')).toBeNull();
  });

  test('renders inline and fenced code with the react-markdown 10 component API', () => {
    render(
      <Markdown
        source={['Inline `value`.', '', '```json', '{"answer": 42}', '```'].join('\n')}
      />
    );

    expect(screen.getByText('value')).toBeInTheDocument();
    expect(screen.getByText('Copy')).toBeInTheDocument();
    expect(screen.getByText('{"answer": 42}')).toBeInTheDocument();
  });

  test.each(['<pre>text</pre>', '<pre></pre>', '<pre><code>a</code><code>b</code></pre>'])(
    'renders malformed raw pre safely: %s', source => {
      expect(() => render(<Markdown source={source} />)).not.toThrow();
    }
  );
});
