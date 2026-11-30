import type { InterfaceLanguage } from "../../features/onboarding/onboarding.types";

const LOCAL_LANGUAGE_PREFIX = "niwa:interface-language:";

export function getStoredInterfaceLanguage(workspaceId: string | null): InterfaceLanguage {
  if (!workspaceId || typeof window === "undefined") return "english";
  const val = window.localStorage.getItem(`${LOCAL_LANGUAGE_PREFIX}${workspaceId}`);
  if (val === "hindi" || val === "hinglish" || val === "english") {
    return val;
  }
  return "english";
}

export function setStoredInterfaceLanguage(
  workspaceId: string | null,
  lang: InterfaceLanguage,
): void {
  if (!workspaceId || typeof window === "undefined") return;
  window.localStorage.setItem(`${LOCAL_LANGUAGE_PREFIX}${workspaceId}`, lang);
}

export interface UiCopy {
  nav: {
    today: string;
    chats: string;
    more: string;
    orders: string;
    leads: string;
    customers: string;
    tasks: string;
    settings: string;
    modules: string;
    aiSettings: string;
    switchBusiness: string;
    activeBusiness: string;
  };
  actions: {
    newOrder: string;
    addLead: string;
    addCustomer: string;
    newTask: string;
    reply: string;
    remindMe: string;
    takeOver: string;
    giveBackToAi: string;
    retry: string;
    finishSetup: string;
    back: string;
    next: string;
    addMoreTools: string;
    hideExtraTools: string;
    setupBusiness: string;
    reviewSetup: string;
    connectWhatsapp: string;
  };
  onboarding: {
    step1Title: string;
    step1Subtitle: string;
    languageLabel: string;
    businessNameLabel: string;
    businessNamePlaceholder: string;
    step2Title: string;
    step2Subtitle: string;
    separateBusinessNote: string;
    step3Title: string;
    step3Subtitle: string;
    includedFoundation: string;
    includedFoundationDesc: string;
    recommendedTools: string;
    optionalTools: string;
    savingText: string;
    existingWorkspaceBanner: string;
    whatsappOptionalNote: string;
  };
  today: {
    title: string;
    subtitle: string;
    manualModeTitle: string;
    manualModeDesc: string;
    unansweredChats: string;
    waitingForHuman: string;
    followUpsDue: string;
    pendingOrders: string;
    overduePayments: string;
    emptyTitle: string;
    emptyDesc: string;
    loadError: string;
    loading: string;
  };
  statuses: {
    READY: string;
    SETTING_UP: string;
    NEEDS_ATTENTION: string;
    DISABLED: string;
  };
}

const COPY_MAP: Record<InterfaceLanguage, UiCopy> = {
  english: {
    nav: {
      today: "Today",
      chats: "Chats",
      more: "More",
      orders: "Orders",
      leads: "Leads",
      customers: "Customers",
      tasks: "Reminders",
      settings: "Settings",
      modules: "Business tools",
      aiSettings: "AI settings",
      switchBusiness: "Switch business",
      activeBusiness: "Active business",
    },
    actions: {
      newOrder: "New order",
      addLead: "Add lead",
      addCustomer: "Add customer",
      newTask: "Remind me",
      reply: "Reply",
      remindMe: "Remind me",
      takeOver: "Take over",
      giveBackToAi: "Give back to AI",
      retry: "Retry",
      finishSetup: "Finish setup",
      back: "Back",
      next: "Continue",
      addMoreTools: "Add more tools",
      hideExtraTools: "Hide extra tools",
      setupBusiness: "Set up your business",
      reviewSetup: "Review business setup",
      connectWhatsapp: "Connect WhatsApp",
    },
    onboarding: {
      step1Title: "Welcome to NiWa",
      step1Subtitle: "Choose your preferred language and confirm your business name.",
      languageLabel: "Interface language",
      businessNameLabel: "Business name",
      businessNamePlaceholder: "e.g., Meera Stores",
      step2Title: "What kind of business do you run?",
      step2Subtitle: "This sets up your daily workspace and recommended tools.",
      separateBusinessNote: "You can add another business anytime as a separate workspace.",
      step3Title: "Your business setup",
      step3Subtitle: "We prepared this setup for your business. You can adjust optional tools anytime.",
      includedFoundation: "Customer records (Included)",
      includedFoundationDesc: "Keep customer profiles, notes, and follow-up reminders in one place.",
      recommendedTools: "Recommended for your business",
      optionalTools: "Additional optional tools",
      savingText: "Saving your business setup...",
      existingWorkspaceBanner: "Your workspace already has active tools. Review or update your setup below.",
      whatsappOptionalNote: "WhatsApp is optional. You can start working manually right away and connect later.",
    },
    today: {
      title: "Today",
      subtitle: "Your next customer work, follow-ups, and daily actions.",
      manualModeTitle: "Manual mode active",
      manualModeDesc: "Work with customers, records, and reminders without WhatsApp. Connect WhatsApp anytime from Settings.",
      unansweredChats: "Unanswered chats",
      waitingForHuman: "Waiting for human",
      followUpsDue: "Follow-ups due today",
      pendingOrders: "Pending orders",
      overduePayments: "Pending payments",
      emptyTitle: "You are all caught up for today",
      emptyDesc: "Start by adding a customer or creating your first business record.",
      loadError: "Could not load today's work. Your data is safe—please retry.",
      loading: "Loading your workspace...",
    },
    statuses: {
      READY: "Ready",
      SETTING_UP: "Setting up",
      NEEDS_ATTENTION: "Needs attention",
      DISABLED: "Disabled",
    },
  },
  hindi: {
    nav: {
      today: "आज",
      chats: "चैट्स",
      more: "और",
      orders: "ऑर्डर्स",
      leads: "लीड्स",
      customers: "ग्राहक",
      tasks: "रिमाइंडर",
      settings: "सेटिंग्स",
      modules: "बिज़नेस टूल्स",
      aiSettings: "AI सेटिंग्स",
      switchBusiness: "बिज़नेस बदलें",
      activeBusiness: "सक्रिय बिज़नेस",
    },
    actions: {
      newOrder: "नया ऑर्डर",
      addLead: "लीड जोड़ें",
      addCustomer: "ग्राहक जोड़ें",
      newTask: "रिमाइंडर सेट करें",
      reply: "जवाब दें",
      remindMe: "याद दिलाएं",
      takeOver: "खुद संभालें",
      giveBackToAi: "AI को वापस दें",
      retry: "फिर से कोशिश करें",
      finishSetup: "सेटअप पूरा करें",
      back: "पीछे",
      next: "आगे बढ़ें",
      addMoreTools: "और टूल्स जोड़ें",
      hideExtraTools: "अतिरिक्त टूल्स छुपाएं",
      setupBusiness: "अपना बिज़नेस सेटअप करें",
      reviewSetup: "सेटअप देखें",
      connectWhatsapp: "WhatsApp जोड़ें",
    },
    onboarding: {
      step1Title: "NiWa में आपका स्वागत है",
      step1Subtitle: "अपनी पसंदीदा भाषा चुनें और बिज़नेस का नाम लिखें।",
      languageLabel: "ऐप की भाषा",
      businessNameLabel: "बिज़नेस का नाम",
      businessNamePlaceholder: "जैसे: मीरा स्टोर्स",
      step2Title: "आप किस तरह का बिज़नेस चलाते हैं?",
      step2Subtitle: "इससे आपका डेली वर्कस्पेस और जरूरी टूल्स तैयार होंगे।",
      separateBusinessNote: "आप बाद में एक अलग वर्कस्पेस में दूसरा बिज़नेस जोड़ सकते हैं।",
      step3Title: "आपका बिज़नेस सेटअप",
      step3Subtitle: "हमने आपके बिज़नेस के लिए यह सेटअप तैयार किया है। आप इसे बदल सकते हैं।",
      includedFoundation: "ग्राहक रिकॉर्ड (शामिल है)",
      includedFoundationDesc: "ग्राहक की जानकारी, नोट्स और रिमाइंडर एक ही जगह रखें।",
      recommendedTools: "आपके बिज़नेस के लिए सुझाए गए टूल्स",
      optionalTools: "अन्य वैकल्पिक टूल्स",
      savingText: "आपका बिज़नेस सेटअप सेव हो रहा है...",
      existingWorkspaceBanner: "आपके वर्कस्पेस में पहले से टूल्स चालू हैं। नीचे अपना सेटअप जांचें।",
      whatsappOptionalNote: "WhatsApp वैकल्पिक है। आप बिना WhatsApp के भी तुरंत काम शुरू कर सकते हैं।",
    },
    today: {
      title: "आज का काम",
      subtitle: "आपके अगले ग्राहक, फॉलो-अप और रोज़मर्रा के काम।",
      manualModeTitle: "मैनुअल मोड चालू है",
      manualModeDesc: "बिना WhatsApp के ग्राहक, रिकॉर्ड और रिमाइंडर मैनेज करें। WhatsApp बाद में Settings से जोड़ें।",
      unansweredChats: "बिना जवाब वाली चैट्स",
      waitingForHuman: "टीम के इंतज़ार में",
      followUpsDue: "आज के फॉलो-अप",
      pendingOrders: "पेंडिंग ऑर्डर्स",
      overduePayments: "बाकी पेमेंट्स",
      emptyTitle: "आज का सारा काम पूरा हो गया है",
      emptyDesc: "शुरुआत करने के लिए नया ग्राहक जोड़ें या पहला रिकॉर्ड बनाएं।",
      loadError: "आज का काम लोड नहीं हो सका। कृपया फिर से कोशिश करें।",
      loading: "आपका वर्कस्पेस लोड हो रहा है...",
    },
    statuses: {
      READY: "तैयार",
      SETTING_UP: "सेटअप हो रहा है",
      NEEDS_ATTENTION: "ध्यान देने की ज़रूरत",
      DISABLED: "बंद",
    },
  },
  hinglish: {
    nav: {
      today: "Today",
      chats: "Chats",
      more: "More",
      orders: "Orders",
      leads: "Leads",
      customers: "Customers",
      tasks: "Reminders",
      settings: "Settings",
      modules: "Business tools",
      aiSettings: "AI settings",
      switchBusiness: "Business badlein",
      activeBusiness: "Active business",
    },
    actions: {
      newOrder: "Naya order",
      addLead: "Lead add karein",
      addCustomer: "Customer add karein",
      newTask: "Remind me",
      reply: "Reply karein",
      remindMe: "Remind me",
      takeOver: "Khud sambhalein",
      giveBackToAi: "AI ko wapas dein",
      retry: "Retry karein",
      finishSetup: "Setup complete karein",
      back: "Peeche",
      next: "Aage badhein",
      addMoreTools: "Aur tools add karein",
      hideExtraTools: "Extra tools chhupayein",
      setupBusiness: "Apna business set up karein",
      reviewSetup: "Setup review karein",
      connectWhatsapp: "WhatsApp connect karein",
    },
    onboarding: {
      step1Title: "NiWa mein swagat hai",
      step1Subtitle: "Apni pasand ki language chunein aur business ka naam confirm karein.",
      languageLabel: "App language",
      businessNameLabel: "Business ka naam",
      businessNamePlaceholder: "Jaise: Meera Stores",
      step2Title: "Aap kis tarah ka business chalate hain?",
      step2Subtitle: "Isse aapka daily workspace aur recommended tools set honge.",
      separateBusinessNote: "Aap baad mein alag workspace mein doosra business add kar sakte hain.",
      step3Title: "Aapka business setup",
      step3Subtitle: "Humne aapke business ke liye yeh setup taiyaar kiya hai. Aap optional tools badal sakte hain.",
      includedFoundation: "Customer records (Included)",
      includedFoundationDesc: "Customer details, notes aur reminders ek jagah rakhein.",
      recommendedTools: "Aapke business ke liye recommended",
      optionalTools: "Aur optional tools",
      savingText: "Aapka business setup save ho raha hai...",
      existingWorkspaceBanner: "Aapke workspace mein pehle se active tools hain. Neeche apna setup review karein.",
      whatsappOptionalNote: "WhatsApp optional hai. Aap bina WhatsApp ke manual kaam turant shuru kar sakte hain.",
    },
    today: {
      title: "Today",
      subtitle: "Aaj ke customer kaam, follow-ups aur zaroori actions.",
      manualModeTitle: "Manual mode active hai",
      manualModeDesc: "Bina WhatsApp ke customers, records aur reminders manage karein. WhatsApp baad mein Settings se connect karein.",
      unansweredChats: "Unanswered chats",
      waitingForHuman: "Human reply ka wait",
      followUpsDue: "Aaj ke follow-ups",
      pendingOrders: "Pending orders",
      overduePayments: "Pending payments",
      emptyTitle: "Aaj ka sab kaam complete hai",
      emptyDesc: "Shuru karne ke liye pehla customer ya business record banayein.",
      loadError: "Today load nahi ho paya. Aapka data safe hai—dobara try karein.",
      loading: "Aapka workspace load ho raha hai...",
    },
    statuses: {
      READY: "Ready",
      SETTING_UP: "Setting up",
      NEEDS_ATTENTION: "Needs attention",
      DISABLED: "Disabled",
    },
  },
};

export function getUiCopy(language?: InterfaceLanguage | null): UiCopy {
  if (language === "hindi" || language === "hinglish") {
    return COPY_MAP[language];
  }
  return COPY_MAP.english;
}
