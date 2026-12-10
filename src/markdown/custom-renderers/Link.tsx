import React from 'react';
import OpenIcon from '@atlaskit/icon/core/link-external';
import { Components } from 'react-markdown';

export const isExternalLink = (href: string): boolean => {
  try {
    return new URL(href, window.location.origin).origin !== window.location.origin;
  } catch {
    return true;
  }
};

export const LinkRenderer: Components['a'] = ({ href, children }) => {
  const isExternal = href ? isExternalLink(href) : false;

  return (
    <a
      href={href}
      target={isExternal ? '_blank' : '_self'}
      rel={isExternal ? 'noopener noreferrer' : ''}
    >
      {children}
      {isExternal && <OpenIcon label="Follow" size="small" />}
    </a>
  );
};
