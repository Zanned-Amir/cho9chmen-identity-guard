import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { type ComponentType, type Ref, useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import WebView, { type WebViewMessageEvent, type WebViewNavigation, type WebViewProps } from 'react-native-webview';
import { checkGuardPage, fetchOfficialDomains, sendGuardFeedback, sendGuardOverride } from '@/features/guard/api';
import { INJECTED_GUARD } from '@/features/guard/injected-guard.generated';
import { recordProtectionVerdict } from '@/features/notifications/notifications';
import { readEnrollmentCode, useSettingsStore } from '@/features/settings/store';
import { hostnameOf, matchesDomain } from '@/shared/domain';
import { resolveLanguage, t } from '@/shared/i18n';
import type { BridgeMessage, GuardVerdict, PageFacts, SensitiveKind } from '@/shared/types';
import { toDisplayUrl, toLoadUrl } from './demo';
import { type DomainStatus, DomainBar } from './DomainBar';
import { BlockScreen, CheckingBar, codeBannerCopy, GuardBanner } from './GuardOverlays';

type GuardStatus = 'idle' | 'checking' | 'allow' | 'warn' | 'block';

/** v14 typings omit the ref methods that exist at runtime. */
interface WebViewHandle {
  injectJavaScript(script: string): void;
  goBack(): void;
}
const GuardWebView = WebView as unknown as ComponentType<WebViewProps & { ref?: Ref<WebViewHandle> }>;

export function ProtectedBrowser({ initialUrl }: { initialUrl: string }) {
  const { language: languageSetting, apiBase, demoServer, companyDomains } = useSettingsStore();
  const language = resolveLanguage(languageSetting);
  const web = useRef<WebViewHandle>(null);
  const [loadUrl, setLoadUrl] = useState(() => toLoadUrl(initialUrl, demoServer));
  const [displayUrl, setDisplayUrl] = useState(initialUrl);
  const [canGoBack, setCanGoBack] = useState(false);
  const domain = hostnameOf(displayUrl) ?? '';

  const { data: official = [] } = useQuery({
    queryKey: ['official-domains', apiBase],
    queryFn: () => fetchOfficialDomains(apiBase),
    staleTime: 6 * 60 * 60_000,
    retry: 1,
  });
  const isOfficial = domain !== '' && matchesDomain(domain, [...official, ...companyDomains]);

  // Verdicts stay in memory for this browsing session only: no history on disk.
  const verdicts = useRef(new Map<string, GuardVerdict>());
  const [status, setStatus] = useState<GuardStatus>('idle');
  const [verdict, setVerdict] = useState<GuardVerdict | null>(null);
  const [overridden, setOverridden] = useState(false);
  const [warningDismissed, setWarningDismissed] = useState(false);
  const [codeKind, setCodeKind] = useState<SensitiveKind | null>(null);
  const [dismissedKind, setDismissedKind] = useState<SensitiveKind | null>(null);

  const pushPageState = useCallback((state: string) => {
    web.current?.injectJavaScript(`window.__cho9chmen&&window.__cho9chmen.setGuardState(${JSON.stringify(state)});true;`);
  }, []);

  useEffect(() => {
    const known = verdicts.current.get(domain) ?? null;
    setVerdict(known);
    setStatus(known ? known.action : 'idle');
    setOverridden(false);
    setWarningDismissed(false);
    setCodeKind(null);
    setDismissedKind(null);
  }, [domain]);

  const applyVerdict = useCallback(
    (v: GuardVerdict) => {
      setVerdict(v);
      setStatus(v.action);
      pushPageState(v.action === 'block' && overridden ? 'overridden' : v.action);
    },
    [overridden, pushPageState],
  );

  const onCredentialFocus = useCallback(
    async (page: PageFacts) => {
      if (isOfficial) {
        setStatus('allow');
        pushPageState('allow');
        return;
      }
      const cached = verdicts.current.get(domain);
      if (cached) return applyVerdict(cached);
      setStatus('checking');
      try {
        const v = await checkGuardPage({ apiBase, url: displayUrl, page, language, enrollmentCode: await readEnrollmentCode() });
        if (v.source !== 'rules_fallback') verdicts.current.set(domain, v);
        applyVerdict(v);
        void recordProtectionVerdict(v);
      } catch {
        // Service unreachable: never silent on a credential page.
        applyVerdict({
          action: 'warn',
          source: 'offline',
          domain,
          impersonated_brand: null,
          official_domains: [],
          reasons: [],
          evidence: [],
          headline: t(language, 'unverified_title'),
          explanation: t(language, 'unverified_body', { domain }),
          allow_override: true,
        });
      }
    },
    [apiBase, applyVerdict, displayUrl, domain, isOfficial, language, pushPageState],
  );

  const onMessage = (event: WebViewMessageEvent) => {
    let message: BridgeMessage;
    try {
      message = JSON.parse(event.nativeEvent.data);
    } catch {
      return;
    }
    if (message.type === 'guard:credential-focus') void onCredentialFocus(message.page);
    else if (message.type === 'guard:blocked-focus') setOverridden(false);
    else if (message.type === 'guard:sensitive-number' && !isOfficial) {
      setCodeKind(message.kind);
      if (!message.kind) setDismissedKind(null);
    }
  };

  const openUrl = (url: string) => setLoadUrl(toLoadUrl(url, demoServer));
  const reportGuardMistake = (v: GuardVerdict) =>
    sendGuardFeedback(apiBase, v.domain || domain || '', 'legitimate', v.action)
      .then((answer) => answer.received === true)
      .catch(() => false);

  const onShouldStartLoadWithRequest = (request: { url: string }) => {
    if (!/^https?:\/\//i.test(request.url)) return false; // no intent:, tel:, file: from web pages
    const mapped = toLoadUrl(request.url, demoServer);
    if (mapped !== request.url) {
      setLoadUrl(mapped);
      return false;
    }
    return true;
  };

  const onNavigationStateChange = (nav: WebViewNavigation) => {
    setCanGoBack(nav.canGoBack);
    setDisplayUrl(toDisplayUrl(nav.url, demoServer));
  };

  const goBack = useCallback(() => {
    if (canGoBack) web.current?.goBack();
    else router.back();
  }, [canGoBack]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      goBack();
      return true;
    });
    return () => sub.remove();
  }, [goBack]);

  const domainStatus: DomainStatus = isOfficial
    ? 'official'
    : status === 'checking'
      ? 'checking'
      : status === 'block'
        ? 'block'
        : status === 'warn'
          ? 'warn'
          : 'unknown';

  const showBlock = status === 'block' && verdict && !overridden;
  const showWarning = status === 'warn' && verdict && !warningDismissed;
  const showCode = codeKind && codeKind !== dismissedKind;

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
      <DomainBar language={language} domain={domain} status={domainStatus} onBack={goBack} />
      <View className="flex-1">
        <GuardWebView
          ref={web}
          source={{ uri: loadUrl }}
          injectedJavaScriptBeforeContentLoaded={INJECTED_GUARD}
          onMessage={onMessage}
          onShouldStartLoadWithRequest={onShouldStartLoadWithRequest}
          onNavigationStateChange={onNavigationStateChange}
          setSupportMultipleWindows={false}
          javaScriptCanOpenWindowsAutomatically={false}
          allowFileAccess={false}
          incognito
        />
        {status === 'checking' ? <CheckingBar language={language} /> : null}
        {showWarning && verdict ? (
          <GuardBanner
            language={language}
            overline={t(language, 'warn_overline')}
            title={verdict.headline ?? t(language, 'warn_title_default')}
            body={verdict.explanation}
            onDismiss={() => setWarningDismissed(true)}
            onReportMistake={() => reportGuardMistake(verdict)}
          />
        ) : null}
        {showCode && codeKind ? (
          <GuardBanner
            language={language}
            overline="Cho9chmen"
            {...codeBannerCopy(language, codeKind)}
            onDismiss={() => setDismissedKind(codeKind)}
          />
        ) : null}
        {showBlock && verdict ? (
          <BlockScreen
            language={language}
            verdict={verdict}
            onRealSite={(d) => openUrl(`https://${d}/`)}
            onLeave={() => router.back()}
            onContinue={() => {
              setOverridden(true);
              pushPageState('overridden');
              void readEnrollmentCode()
                .then((code) => sendGuardOverride(apiBase, code))
                .catch(() => undefined);
            }}
            onReportMistake={() => reportGuardMistake(verdict)}
          />
        ) : null}
      </View>
    </SafeAreaView>
  );
}
