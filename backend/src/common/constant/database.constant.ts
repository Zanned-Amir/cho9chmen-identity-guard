// ─── Constraint → Human-readable message map ───────────────────────────────
export const UNIQUE_CONSTRAINT_MESSAGES: Record<string, string> = {
  UQ_users_email: 'Email is already taken',
  UQ_users_username: 'Username is already taken',
  UQ_categories_name: 'Category name already exists',
  // Add all your named constraints here
};

export const FK_CONSTRAINT_MESSAGES: Record<string, string> = {
  fk_session_user_id: 'User does not exist',
  fk_refresh_token_session_id: 'Session does not exist',
  // add more here...
};

export const CHECK_CONSTRAINT_MESSAGES: Record<string, string> = {
  check_category_type: 'Category type must be either "root" or "sub"',
  // add more here...
};
