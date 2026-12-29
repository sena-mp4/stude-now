export const SUPPORTED_LOCALES = [
  "pt-BR",
  "en",
  "es",
  "fr",
  "de",
  "it",
  "ja",
  "ko",
  "zh-CN",
  "hi",
] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

export interface LocaleMeta {
  code: Locale;
  nativeName: string;
  englishName: string;
  htmlLang: string;
  intlLocale: string;
  currency: "BRL" | "USD";
}

export const LOCALE_META: Record<Locale, LocaleMeta> = {
  "pt-BR": {
    code: "pt-BR",
    nativeName: "Português (Brasil)",
    englishName: "Portuguese (Brazil)",
    htmlLang: "pt-BR",
    intlLocale: "pt-BR",
    currency: "BRL",
  },
  en: {
    code: "en",
    nativeName: "English",
    englishName: "English",
    htmlLang: "en",
    intlLocale: "en-US",
    currency: "USD",
  },
  es: {
    code: "es",
    nativeName: "Español",
    englishName: "Spanish",
    htmlLang: "es",
    intlLocale: "es-ES",
    currency: "USD",
  },
  fr: {
    code: "fr",
    nativeName: "Français",
    englishName: "French",
    htmlLang: "fr",
    intlLocale: "fr-FR",
    currency: "USD",
  },
  de: {
    code: "de",
    nativeName: "Deutsch",
    englishName: "German",
    htmlLang: "de",
    intlLocale: "de-DE",
    currency: "USD",
  },
  it: {
    code: "it",
    nativeName: "Italiano",
    englishName: "Italian",
    htmlLang: "it",
    intlLocale: "it-IT",
    currency: "USD",
  },
  ja: {
    code: "ja",
    nativeName: "日本語",
    englishName: "Japanese",
    htmlLang: "ja",
    intlLocale: "ja-JP",
    currency: "USD",
  },
  ko: {
    code: "ko",
    nativeName: "한국어",
    englishName: "Korean",
    htmlLang: "ko",
    intlLocale: "ko-KR",
    currency: "USD",
  },
  "zh-CN": {
    code: "zh-CN",
    nativeName: "简体中文",
    englishName: "Simplified Chinese",
    htmlLang: "zh-CN",
    intlLocale: "zh-CN",
    currency: "USD",
  },
  hi: {
    code: "hi",
    nativeName: "हिन्दी",
    englishName: "Hindi",
    htmlLang: "hi",
    intlLocale: "hi-IN",
    currency: "USD",
  },
};

export interface PlanTranslation {
  name: string;
  cadenceLabel: string;
  monthlyEquivalent?: string;
  usdMonthlyEquivalent?: string;
  badge?: string;
  features: [string, string] | [string, string, string];
}

export interface LegalSection {
  title: string;
  body: string;
}

export interface TranslationDict {
  common: {
    brandName: string;
    loading: string;
    back: string;
    cancel: string;
    save: string;
    open: string;
    close: string;
    retry: string;
    comingSoon: string;
    active: string;
    inactive: string;
    xpUnit: string;
    levelLabel: string;
    languageLabel: string;
    soundOn: string;
    soundOff: string;
    soundToggleAria: string;
    streakDaySingular: string;
    streakDayPlural: string;
    googleLogin: string;
    googleConnecting: string;
    googleLoginError: string;
    googleConnectError: string;
    googleDemoUnavailable: string;
  };
  nav: {
    primaryAria: string;
    bottomAria: string;
    home: string;
    study: string;
    account: string;
  };
  theme: {
    activateDark: string;
    activateLight: string;
    darkMode: string;
    lightMode: string;
  };
  streak: {
    daysInARow: string;
    freezeReady: string;
    freezeUsed: string;
    shieldRestoredNotice: string;
    updatedNotice: string;
    batchClosedNotice: string;
  };
  onboarding: {
    skip: string;
    back: string;
    next: string;
    start: string;
    steps: [
      { title: string; body: string },
      { title: string; body: string },
      { title: string; body: string },
    ];
  };
  home: {
    title: string;
    subtitle: string;
    sendAnotherMaterial: string;
    seeAllInStudy: string;
    openStudy: string;
    materialSavedTitle: string;
    materialSavedDesc: string;
    goToStudy: string;
    practiceExamples: string;
    savedMaterialsCount: string;
    mascotGreeting: string;
    mascotReady: string;
    valueCues: [string, string, string];
  };
  capture: {
    materialTypeAria: string;
    tabs: {
      nota: string;
      pdf: string;
      foto: string;
      audio: string;
    };
    notePlaceholder: string;
    minChars: string;
    charCount: string;
    createQuestions: string;
    generating: string;
    choosePdf: string;
    photoPrompt: string;
    audioLocked: string;
    recordAudio: string;
    stopRecording: string;
    recordingStatus: string;
    preparingStatus: string;
    readingPdfStatus: string;
    scannedPdfError: string;
    pdfReadError: string;
    preparingPhotoStatus: string;
    photoReadError: string;
    noMicError: string;
    demoModeReason: string;
    limitReachedReason: string;
    tempFailReason: string;
    offlineReason: string;
    savedLocallyStatus: string;
    noQuestionsGenerated: string;
    wave1ReadyStatus: string;
    wave2AddedStatus: string;
    wave2UnavailableStatus: string;
    offlineSavedStatus: string;
    noteLabelPrefix: string;
    audioMaterialLabel: string;
    privacyWarning: string;
    loaderReading: string;
    loaderBuilding: string;
    loaderHint: string;
  };
  study: {
    title: string;
    subtitle: string;
    newMaterial: string;
    emptyTitle: string;
    emptyDesc: string;
    sendFirstMaterial: string;
    practiceExamples: string;
    backToStudy: string;
    kinds: {
      nota: string;
      pdf: string;
      foto: string;
      audio: string;
    };
    statuses: {
      ready: string;
      partial: string;
      pending: string;
    };
    dueCountBadge: string;
    respondBatch: string;
    moreQuestionsInMaterial: string;
    legacySavedLabel: string;
    yourReviewTitle: string;
    questionsCountBadge: string;
    reviewAll: string;
    redoWrong: string;
    exportAnkiCsv: string;
    examAndClassToggle: string;
    shareClass: string;
    examLabelPrefix: string;
    newClassPlaceholder: string;
    saveClass: string;
    dailyQuestsTitle: string;
    defaultClassTitle: string;
  };
  quiz: {
    sessionTitle: string;
    onlyWrongBadge: string;
    progressAria: string;
    progressStep: string;
    optionsAria: string;
    correctAria: string;
    incorrectAria: string;
    confirm: string;
    showHint: string;
    hideHint: string;
    correctFeedback: string;
    incorrectFeedback: string;
    inMaterial: string;
    howWasRecall: string;
    fsrs: {
      errei: string;
      dificil: string;
      bom: string;
      facil: string;
    };
    dueNow: string;
    dueMin: string;
    dueHours: string;
    dueDays: string;
    dueMonths: string;
    heartsLabel: string;
    freeFocusMode: string;
    comboStreak: string;
    xpEarnedPop: string;
    yourGrade: string;
    correctOfTotal: string;
    batchCompletedDefault: string;
    doAnotherBatch: string;
    generatingAnotherBatch: string;
    anotherBatchUnavailable: string;
    anotherBatchDemoNotice: string;
    anotherBatchLimitNotice: string;
    anotherBatchError: string;
    wave2ReadyNotice: string;
    shareResult: string;
    copiedSummary: string;
    downloadedCard: string;
    loginPromptTitle: string;
    continueNow: string;
    loginDemoUnavailable: string;
    continueLocal: string;
  };
  readiness: {
    defineExamDate: string;
    questionsNow: string;
    dailyGoalDone: string;
    todayGoalDone: string;
    examCountdown: string;
  };
  gamification: {
    quests: {
      batchTitle: string;
      correctTitle: string;
      materialTitle: string;
      doneBadge: string;
      xpReward: string;
    };
    mascot: {
      idle: string;
      thinking: string;
      cheering: string;
      encouraging: string;
      streak: string;
      celebrate: string;
    };
  };
  account: {
    doneToday: string;
    fromYourMaterial: string;
    anotherTrick: string;
    tricks: [
      { title: string; body: string },
      { title: string; body: string },
      { title: string; body: string },
    ];
    reminders: string;
    pushUnavailable: string;
    pushUnsupported: string;
    pushDenied: string;
    pushSubscribed: string;
    pushError: string;
    exportAnki: string;
    viewQuickGuide: string;
    dailyGoalLabel: string;
    dailyGoalOption: string;
    plansHeading: string;
    softWallSummary: string;
    planActiveTitle: string;
    validUntil: string;
    trialOpenLabel: string;
    trialDaysLeftDevice: string;
    trialDaysLeftAccount: string;
    freeModeLabel: string;
    freeModeDetail: string;
    checkoutPaidNotice: string;
    checkoutCanceledNotice: string;
    checkoutErrorDefault: string;
    checkoutOfflineError: string;
    checkoutLoginRequired: string;
    subscribePix: string;
    generatingPix: string;
    payGlobalCard: string;
    openingCheckout: string;
    globalCardHint: string;
    pixBrazilOption: string;
    deleteAccountTrigger: string;
    deletePrivacyTitle: string;
    deletePrivacyBody: string;
    confirmDelete: string;
    deleteSuccess: string;
    deleteServerError: string;
    privacyTermsTitle: string;
    privacyTermsDesc: string;
    privacyLinkLabel: string;
    termsLinkLabel: string;
    storageSummaryActive: string;
    exportJson: string;
    exportJsonDone: string;
    plansRefundNotice: string;
    plans: {
      boost: PlanTranslation;
      mensal: PlanTranslation;
      semestral: PlanTranslation;
      turma: PlanTranslation;
      anual: PlanTranslation;
    };
  };
  classJoin: {
    notFoundTitle: string;
    notFoundDesc: string;
    backHome: string;
    classLinkLabel: string;
    membersParticipating: string;
    localClassView: string;
    joinClass: string;
    joiningClass: string;
    shareWhatsapp: string;
    whatsappText: string;
    whatsappFallbackText: string;
    doTwoMinReview: string;
    demoLocalJoinMsg: string;
    loginToJoin: string;
    joinedSuccess: string;
    offlineJoinError: string;
  };
  notifications: {
    steps: [
      { title: string; body: string },
      { title: string; body: string },
      { title: string; body: string },
      { title: string; body: string },
      { title: string; body: string },
    ];
  };
  email: {
    footerNotice: string;
    paymentSubject: string;
    paymentTitle: string;
    paymentText1: string;
    paymentText2: string;
    paymentText3: string;
    paymentHtml1: string;
    paymentHtml2: string;
    paymentCta: string;
    endingSoonSubject: string;
    endingSoonLessOneDay: string;
    endingSoonDays: string;
    endingSoonStreak: string;
    endingSoonNoStreak: string;
    endingSoonText1: string;
    endingSoonText3: string;
    endingSoonTitle: string;
    endingSoonHtml1: string;
    endingSoonHtml2: string;
    endingSoonCta: string;
    softWallSubject: string;
    softWallText1: string;
    softWallText2: string;
    softWallText3: string;
    softWallTitle: string;
    softWallHtml1: string;
    softWallHtml2: string;
    softWallCta: string;
    reviewSingular: string;
    reviewPlural: string;
    reviewSubject: string;
    reviewTopicLine: string;
    reviewFallbackLine: string;
    reviewText1: string;
    reviewText3: string;
    reviewTitle: string;
    reviewHtml1: string;
    reviewCta: string;
  };
  legal: {
    backHome: string;
    goAccount: string;
    readPrivacy: string;
    readTerms: string;
    lastUpdatedLabel: string;
    lastUpdatedDate: string;
    footerPrivacy: string;
    footerTerms: string;
    privacyBadge: string;
    privacyTitle: string;
    privacySubtitle: string;
    privacySections: LegalSection[];
    termsBadge: string;
    termsTitle: string;
    termsSubtitle: string;
    termsSections: LegalSection[];
  };
  commitment: {
    title: string;
    subtitle: string;
    targetLabel: string;
    daysShort: string;
    paceLabel: string;
    paceValue: string;
    minutesApprox: string;
    pledgeButton: string;
    pledgeActive: string;
    editGoalButton: string;
    sheetTitle: string;
    sheetSubtitle: string;
    todayProgress: string;
    todayDoneBadge: string;
    nextMilestone: string;
    nextMilestoneSingular: string;
    achievedTitle: string;
    streakShieldInfo: string;
    shieldPopoverTitle: string;
    shieldPopoverBody: string;
    toastSaved: string;
    onboardingTitle: string;
    onboardingSubtitle: string;
    stages: {
      start: string;
      momentum: string;
      halfway: string;
      almost: string;
      achieved: string;
    };
  };
  studyFilters: {
    searchPlaceholder: string;
    clearSearch: string;
    allChip: string;
    dueChip: string;
    resultsCount: string;
    noMatchesTitle: string;
    noMatchesDesc: string;
    resetFilters: string;
    ankiExportedToast: string;
  };
  resilience: {
    offlineToast: string;
    backOnlineToast: string;
    timeoutError: string;
    captivePortalError: string;
    networkError: string;
    aiOutageError: string;
    sessionExpiredNoteKept: string;
    retryButton: string;
    paymentPendingTitle: string;
    paymentPendingDesc: string;
    paymentVerifyButton: string;
    paymentVerifiedToast: string;
    paymentStillPending: string;
    classNotFoundError: string;
  };
  retention: {
    nudgeBadge: string;
    nudgeDismissAria: string;
    unfinishedTitle: string;
    unfinishedBody: string;
    unfinishedCta: string;
    weakTopicTitle: string;
    weakTopicBody: string;
    weakTopicCta: string;
    streakRescueTitle: string;
    streakRescueBody: string;
    streakRescueCta: string;
    dueReviewTitle: string;
    dueReviewBody: string;
    dueReviewCta: string;
    prefsTitle: string;
    prefsSubtitle: string;
    preferredHourLabel: string;
    quietHoursLabel: string;
    smartSchedulingLabel: string;
  };
}
