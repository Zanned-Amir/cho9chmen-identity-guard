import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { isRtl, t } from '@/shared/i18n';
import type { GuardLanguage, GuardVerdict, SensitiveKind } from '@/shared/types';

function reasonText(language: GuardLanguage, code: string, label: string, verdict: GuardVerdict) {
  if (code === 'ai_signal') return label; // AI-written, already in the user's language
  const text = t(language, `reason_${code}`, { domain: verdict.domain, brand: verdict.impersonated_brand ?? '' });
  return text === `reason_${code}` ? label : text;
}

/** Reports a mistake once, then shows a thank-you line in its place. */
function FeedbackLink({ language, onReport }: { language: GuardLanguage; onReport: () => Promise<boolean> }) {
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle');
  if (state === 'sent' || state === 'failed') {
    return (
      <Text accessibilityLiveRegion="polite" className="py-2 text-center text-xs text-secondary">
        {t(language, state === 'sent' ? 'feedback_thanks' : 'feedback_failed')}
      </Text>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      disabled={state === 'sending'}
      className={`items-center py-2 ${state === 'sending' ? 'opacity-60' : ''}`}
      onPress={async () => {
        setState('sending');
        setState((await onReport().catch(() => false)) ? 'sent' : 'failed');
      }}
    >
      <Text className="text-xs text-secondary underline">{t(language, 'feedback_mistake')}</Text>
    </Pressable>
  );
}

/** Navy backdrop (30 %), white card (60 %), red strip and danger text (10 %): docs/brand/COLORS.md. */
export function BlockScreen({
  language,
  verdict,
  onRealSite,
  onLeave,
  onContinue,
  onReportMistake,
}: {
  language: GuardLanguage;
  verdict: GuardVerdict;
  onRealSite: (domain: string) => void;
  onLeave: () => void;
  onContinue: () => void;
  onReportMistake: () => Promise<boolean>;
}) {
  const realDomain = verdict.official_domains[0] ?? null;
  const reasons = [...verdict.reasons.map((r) => reasonText(language, r.code, r.label, verdict)), ...verdict.evidence].filter(
    (r, i, all) => r && all.indexOf(r) === i,
  );
  const align = isRtl(language) ? 'text-right' : 'text-left';
  return (
    <View className="absolute inset-0 bg-primary/95 px-4 py-10" accessibilityViewIsModal>
      <ScrollView contentContainerClassName="flex-grow justify-center">
        <View className="overflow-hidden rounded-2xl bg-background">
          <View className="bg-error px-5 py-3">
            <Text className="text-[13px] font-semibold uppercase tracking-wider text-white">{t(language, 'blocked_overline')}</Text>
          </View>
          <View className="p-5">
            <Text className={`font-heading text-2xl text-red-700 ${align}`}>{verdict.headline ?? t(language, 'blocked_overline')}</Text>
            {verdict.explanation ? <Text className={`mt-2 text-lg leading-7 text-foreground ${align}`}>{verdict.explanation}</Text> : null}
            <View className="mt-5 overflow-hidden rounded-xl border border-border-subtle">
              <View className="flex-row items-center justify-between gap-3 px-3 py-2.5">
                <Text className="text-sm text-secondary">{t(language, 'this_page')}</Text>
                <Text className="shrink text-sm font-semibold text-red-700">{verdict.domain}</Text>
              </View>
              {realDomain ? (
                <View className="flex-row items-center justify-between gap-3 border-t border-border-subtle px-3 py-2.5">
                  <Text className="text-sm text-secondary">{t(language, 'real_site')}</Text>
                  <Text className="shrink text-sm font-semibold text-green-700">{realDomain}</Text>
                </View>
              ) : null}
            </View>
            {reasons.length > 0 ? (
              <>
                <Text className={`mt-5 text-sm font-semibold text-foreground ${align}`}>{t(language, 'why_blocked')}</Text>
                {reasons.slice(0, 6).map((r) => (
                  <Text key={r} className={`mt-1.5 text-sm leading-5 text-secondary ${align}`}>
                    • {r}
                  </Text>
                ))}
              </>
            ) : null}
            <Pressable
              accessibilityRole="button"
              className="mt-6 items-center rounded-xl bg-primary py-4 active:bg-primary-hover"
              onPress={() => (realDomain ? onRealSite(realDomain) : onLeave())}
            >
              <Text className="font-heading text-base text-white">{t(language, realDomain ? 'go_real_site' : 'leave_page')}</Text>
            </Pressable>
            {verdict.allow_override ? (
              <Pressable accessibilityRole="button" className="mt-3 items-center py-2" onPress={onContinue}>
                <Text className="text-sm text-secondary underline">{t(language, 'continue_anyway')}</Text>
              </Pressable>
            ) : null}
            <View className="mt-4 border-t border-border-subtle pt-2">
              <FeedbackLink language={language} onReport={onReportMistake} />
            </View>
          </View>
          <View className="border-t border-border-subtle bg-subtle px-5 py-3">
            <Text className="text-xs text-secondary">{t(language, 'protected_by')}</Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

export function CheckingBar({ language }: { language: GuardLanguage }) {
  return (
    <View className="absolute left-4 right-4 top-3 flex-row items-center gap-3 rounded-xl border border-warning bg-amber-50 px-4 py-3">
      <View className="h-3 w-3 rounded-full bg-warning" />
      <View className="shrink">
        <Text className="text-sm text-foreground">{t(language, 'checking')}</Text>
        <Text className="text-xs text-secondary">{t(language, 'checking_hint')}</Text>
      </View>
    </View>
  );
}

const CODE_KEYS: Record<SensitiveKind, [string, string]> = {
  otp: ['code_otp_title', 'code_otp_body'],
  card: ['code_card_title', 'code_card_body'],
  national_id: ['code_id_title', 'code_id_body'],
};

/** Amber banner: warning verdicts and the « Ma tab3ath 7atta code! » guard. */
export function GuardBanner({
  language,
  overline,
  title,
  body,
  onDismiss,
  onReportMistake,
}: {
  language: GuardLanguage;
  overline: string;
  title: string;
  body: string | null;
  onDismiss: () => void;
  /** Only on verdict warnings; the code guard has nothing to report. */
  onReportMistake?: () => Promise<boolean>;
}) {
  const align = isRtl(language) ? 'text-right' : 'text-left';
  return (
    <View className="absolute bottom-6 left-4 right-4 rounded-xl border-l-4 border-warning bg-background p-4 shadow-lg" accessibilityRole="alert">
      <Text className={`text-[13px] font-semibold uppercase tracking-wider text-amber-700 ${align}`}>{overline}</Text>
      <Text className={`mt-1 font-heading text-lg text-foreground ${align}`}>{title}</Text>
      {body ? <Text className={`mt-2 text-sm leading-5 text-foreground ${align}`}>{body}</Text> : null}
      <View className="mt-3 flex-row items-center justify-end gap-3">
        {onReportMistake ? <FeedbackLink language={language} onReport={onReportMistake} /> : null}
        <Pressable accessibilityRole="button" className="rounded-lg bg-primary px-4 py-2.5" onPress={onDismiss}>
          <Text className="font-heading text-sm text-white">{t(language, 'warn_continue')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function codeBannerCopy(language: GuardLanguage, kind: SensitiveKind) {
  const [title, body] = CODE_KEYS[kind];
  return { title: t(language, title), body: t(language, body) };
}
