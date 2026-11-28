// Design tokens from docs/brand (60-30-10; verdict colours take the 10 % slot, no orange next to red).
export const GUARD_CSS = `
:host { all: initial; }
.c9 { font-family: 'C9 Inter', 'C9 Cairo', system-ui, -apple-system, 'Segoe UI', sans-serif; color: #050E1F; -webkit-font-smoothing: antialiased; }
.c9 *, .c9 *::before, .c9 *::after { box-sizing: border-box; margin: 0; padding: 0; }
.c9 h2, .c9 .c9-heading { font-family: 'C9 Instrument', 'C9 Cairo', system-ui, sans-serif; }

.c9-overlay { position: fixed; inset: 0; z-index: 2147483647; display: grid; place-items: center; padding: 24px;
  background: rgba(13, 40, 83, 0.94); overflow-y: auto; animation: c9-fade .15s ease-out; }
.c9-card { width: 100%; max-width: 540px; background: #FFFFFF; border-radius: 16px; overflow: hidden;
  box-shadow: 0 24px 64px rgba(5, 14, 31, 0.45); }
.c9-strip { display: flex; align-items: center; gap: 10px; padding: 12px 24px; background: #E5484D; color: #FFFFFF;
  font: 600 13px/1.4 'C9 Inter', 'C9 Cairo', sans-serif; letter-spacing: .04em; text-transform: uppercase; }
.c9-body { padding: 24px; }
.c9-title { font-size: 24px; line-height: 1.3; font-weight: 600; color: #B42D31; }
.c9-text { margin-top: 8px; font-size: 18px; line-height: 1.6; color: #050E1F; }
.c9-compare { margin-top: 20px; border: 1px solid #EEEDEA; border-radius: 12px; overflow: hidden; }
.c9-compare-row { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 10px 14px; font-size: 14px; line-height: 1.5; }
.c9-compare-row + .c9-compare-row { border-top: 1px solid #EEEDEA; }
.c9-compare-row span:first-child { color: #66635C; }
.c9-domain { font-weight: 600; direction: ltr; unicode-bidi: isolate; overflow-wrap: anywhere; }
.c9-domain.bad { color: #B42D31; } .c9-domain.good { color: #1E7A36; }
.c9-label { margin-top: 20px; font-size: 14px; line-height: 1.25; font-weight: 600; color: #050E1F; }
.c9-list { margin-top: 8px; padding-inline-start: 18px; font-size: 14px; line-height: 1.5; color: #66635C; }
.c9-list li + li { margin-top: 4px; }
.c9-actions { display: flex; flex-direction: column; align-items: stretch; gap: 12px; margin-top: 24px; }
.c9-btn { font: 600 16px/1 'C9 Instrument', 'C9 Cairo', sans-serif; letter-spacing: .01em; padding: 14px 20px; border-radius: 10px;
  border: 0; cursor: pointer; background: #0D2853; color: #FFFFFF; }
.c9-btn:hover { background: #0B2148; } .c9-btn:focus-visible, .c9-link:focus-visible { outline: 3px solid #8EA6CC; outline-offset: 2px; }
.c9-btn.secondary { background: #FFFFFF; color: #0D2853; border: 1px solid #E0DED9; }
.c9-link { align-self: center; font-family: inherit; background: none; border: 0; cursor: pointer; color: #66635C; font-size: 14px; line-height: 1.5; text-decoration: underline; }
.c9-feedback-row { display: flex; justify-content: center; margin-top: 16px; padding-top: 14px; border-top: 1px solid #EEEDEA; }
.c9-feedback { font-size: 13px; color: #66635C; }
.c9-feedback[disabled] { opacity: .6; cursor: default; }
.c9-note { margin: 0; font-size: 13px; line-height: 1.5; color: #66635C; text-align: center; }
.c9-footer { display: flex; align-items: center; gap: 8px; padding: 12px 24px; background: #F7F6F4; border-top: 1px solid #EEEDEA;
  font-size: 12px; line-height: 1.4; color: #66635C; }
.c9-footer svg { flex: none; }

.c9-bar { position: fixed; top: 16px; left: 50%; transform: translateX(-50%); z-index: 2147483647; display: flex; align-items: center; gap: 12px;
  padding: 10px 16px; background: #FEF4E6; border: 1px solid #F1A92B; border-radius: 12px; box-shadow: 0 8px 24px rgba(5, 14, 31, .18);
  font-size: 14px; line-height: 1.4; color: #050E1F; animation: c9-fade .15s ease-out; }
.c9-bar small { display: block; color: #66635C; font-size: 12px; }
.c9-spinner { width: 18px; height: 18px; border-radius: 50%; border: 2.5px solid #F8C76B; border-top-color: #B97A12; animation: c9-spin .8s linear infinite; flex: none; }

.c9-banner { position: fixed; top: 16px; inset-inline-end: 16px; z-index: 2147483647; width: min(400px, calc(100vw - 32px));
  background: #FFFFFF; border-radius: 12px; border-inline-start: 5px solid #F1A92B; box-shadow: 0 12px 32px rgba(5, 14, 31, .22);
  padding: 16px 18px; animation: c9-fade .15s ease-out; }
.c9-banner-head { display: flex; align-items: center; gap: 10px; }
.c9-banner-icon { flex: none; width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; background: #FEF4E6; color: #B97A12; }
.c9-banner h2 { font-size: 18px; line-height: 1.3; font-weight: 600; color: #050E1F; }
.c9-banner p { margin-top: 8px; font-size: 14px; line-height: 1.5; color: #050E1F; }
.c9-banner .c9-overline { font-size: 13px; line-height: 1.4; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; color: #B97A12; }
.c9-banner .c9-actions { flex-direction: row; justify-content: flex-end; align-items: center; margin-top: 14px; gap: 14px; }
.c9-banner .c9-btn { padding: 10px 16px; font-size: 14px; }

@keyframes c9-spin { to { transform: rotate(360deg); } }
@keyframes c9-fade { from { opacity: 0; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .c9-spinner, .c9-overlay, .c9-bar, .c9-banner { animation: none; } }
`;
