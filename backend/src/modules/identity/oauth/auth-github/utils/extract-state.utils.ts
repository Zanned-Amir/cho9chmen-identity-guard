import type { GithubOAuthState } from '../types/github-google.types';

export const extractStateGithub = (state: string): GithubOAuthState => {
  if (!state) {
    return {
      device_fingerprint: null,
      auth_type: 'none',
      user_id: null,
      action: null,
      link_token: null,
      login_scope: 'customer',
      redirect: null,
    };
  }

  const decoded = JSON.parse(
    Buffer.from(state, 'base64').toString('ascii'),
  ) as GithubOAuthState;
  const device_fingerprint = decoded.device_fingerprint;
  const auth_type = decoded.auth_type;
  const user_id = decoded.user_id;
  const action = decoded.action;
  const link_token = decoded.link_token;
  const login_scope = decoded.login_scope;
  const redirect = decoded.redirect;

  return {
    device_fingerprint,
    auth_type,
    user_id,
    action,
    link_token,
    login_scope,
    redirect,
  };
};
