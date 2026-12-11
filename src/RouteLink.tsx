import React from 'react';
import { useNavigate } from 'react-router-dom';
import { navigateToRouteHref } from './routing-mode';

export type RouteLinkProps = {
  to: string;
  children?: React.ReactNode;
};

export const RouteLink: React.FC<RouteLinkProps> = ({ to, children }) => {
  const navigate = useNavigate();

  const handleClick: React.MouseEventHandler<HTMLAnchorElement> = event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }

    event.preventDefault();
    navigateToRouteHref(navigate, to);
  };

  return <a href={to} onClick={handleClick}>{children}</a>;
};
