"use client";

import React, { createContext, useContext, useState, useEffect } from 'react';

type Language = 'en' | 'ar';

interface LanguageContextType {
    language: Language;
    setLanguage: (lang: Language) => void;
    t: (key: string) => string;
    isRTL: boolean;
}

const translations = {
    en: {
        home: "Home",
        laptops: "Laptops",
        pcs: "PCs",
        contact: "Contact Us",
        searchPlaceholder: "Search models...",
        viewDetails: "View Details",
        price: "Price",
        egp: "EGP",
        specifications: "Specifications",
        relatedProducts: "Related Products",
        contactCompany: "Contact Company",
        copyright: "© 2026 Hi-sense. All rights reserved.",
        categories: "Categories",
        all: "All",
        brand: "Brand",
        
        // Home Page
        heroBadge: "Used laptops & PC parts — Heliopolis, Cairo",
        heroTitle: "Hi-sense",
        heroDesc: "Used laptops and PC components with live prices from our catalog.",
        browseLaptops: "Browse Laptops",
        pcParts: "PC Parts",
        statsProducts: "Products Listed",
        statsCustomers: "Happy Customers",
        statsTested: "Tested Devices",
        statsUpdates: "Price Updates",
        whatWeOffer: "What We Offer",
        browseCategories: "Browse Categories",
        browseCategoriesDesc: "Find the perfect laptop or PC component for your needs and budget.",
        laptopBrandList: "HP, Dell, Lenovo, Acer, Asus & more",
        pcPartList: "RAM, SSD, HDD, Monitors & more",
        shopNow: "Shop Now",
        whyHisense: "Why Hi-sense",
        whyChooseUs: "Why Choose Us?",
        whyChooseUsDesc: "We're committed to delivering the best experience every time.",
        featuresQualityTitle: "Check the condition",
        featuresQualityDesc: "Ask us about the condition of any device before you buy.",
        featuresPriceTitle: "Best Prices",
        featuresPriceDesc: "The price you see in the catalog is the price we quote.",
        featuresDailyTitle: "Updated Daily",
        featuresDailyDesc: "The catalog is updated whenever new stock arrives.",
        featuresTrustTitle: "Visit or message us",
        featuresTrustDesc: "Visit us in Heliopolis or message us on Facebook.",
        ctaTitle: "Ready to find your next device?",
        ctaDesc: "Browse our full catalog and get the best deal today.",
        viewAllLaptops: "View All Laptops",

        // Footer
        footerDesc: "Used laptops and PC components in Heliopolis, Cairo.",
        footerBrowse: "Browse",
        footerContact: "Contact Info",
        footerAddress: "Cairo, Egypt",

        // Contact Page
        contactSubtitle: "We are here to help you find the best laptop or PC component for your needs.",
        generalManager: "General Manager",
        phone1: "Ahmed - Phone 1",
        phone2: "Ahmed - Phone 2",
        karem: "Karem",
        mallPhone: "Mall Phone",
        whatsappManager: "WhatsApp Mohamed Galal",
        whatsappAhmed: "WhatsApp Ahmed",
        whatsappKarem: "WhatsApp Karem",
        location: "Location",

        // PC Subcategories
        'hdd-ssd': "HDD & SSD",
        'monitors': "Monitors",
        'mice-keyboards': "Mice & Keyboards",
        'ram': "RAM",
        'graphics': "Graphics Cards",
        'desktops': "Desktop PCs",
        'accessories': "Accessories",

        // Grids & Confirm Delete Dialog
        addDevice: "Add Device",
        confirmDelete: "Confirm Delete",
        confirmDeleteMsg: "Are you sure you want to delete",
        cancel: "Cancel",
        delete: "Delete",
        noProducts: "No products found matching your criteria.",

        // Add / Edit Modal
        addNewDevice: "Add New Device",
        editDevice: "Edit Device",
        fillDetails: "Fill in the device details below",
        modifyDetails: "Modify details of this product",
        categoryLabel: "Category *",
        sectionLabel: "Section *",
        brandLabel: "Brand *",
        modelLabel: "Model *",
        specsLabel: "Specifications *",
        priceLabel: "Price (EGP) *",
        saveChanges: "Save Changes",
        saving: "Saving...",

        // Auth UI & Extras
        admin: "Admin",
        login: "Login",
        register: "Register",
        logout: "Logout",
        hi: "Hi",
        adminPanel: "Admin Panel",

        // Footer & Social
        followUs: "Follow Us",
        footerSocialDesc: "New stock and price updates on our Facebook page.",
        visitFacebook: "Visit our Facebook page",

        // Contact Page Extra
        mohamedGalal: "Mohamed Galal",
        address: "50 El-Khalifa El-Maamoun, Manshîyet el Bakri, Heliopolis, Cairo Governorate 4460043",

        // ProductCard & Grids Extra
        edit: "Edit",
        actionCannotBeUndone: "This action cannot be undone.",

        // Login & Register Pages
        welcomeBack: "Welcome back",
        signInDesc: "Sign in to your Hi-sense account",
        dontHaveAccount: "Don't have an account?",
        createOne: "Create one",
        adminDefault: "Admin default:",
        createAccount: "Create account",
        joinHisense: "Join Hi-sense to browse our catalog",
        fullName: "Full Name",
        phoneField: "Phone",
        confirmPassword: "Confirm Password",
        fullNamePlaceholder: "Your name",
        passwordPlaceholder: "Your password",
        confirmPasswordPlaceholder: "Repeat password",
        alreadyHaveAccount: "Already have an account?",
        signIn: "Sign in",
        featured: "Featured laptops",
        availableNow: "Available now",
        loading: "Loading...",
        loadError: "Could not load products. Please try again.",
        retry: "Retry",
        callUs: "Call us",
        whatsapp: "WhatsApp",
        sortPriceAsc: "Price: low to high",
        sortPriceDesc: "Price: high to low",
        sortDefault: "Default order",
        results: "results",
        addToCart: "Add to cart",
        addAnother: "Add another",
        addedToCart: "Added to cart",
        loginToBuy: "Log in to buy",
        cart: "Cart",
        cartEmpty: "Your cart is empty",
        cartEmptyDesc: "Add a laptop or PC part and it will show up here.",
        cartLoginPrompt: "Log in to see your cart and buy via WhatsApp.",
        clearCart: "Clear cart",
        removeFromCart: "Remove",
        subtotal: "Subtotal",
        checkoutWhatsApp: "Buy via WhatsApp",
        checkoutWhatsAppNote: "Opens a WhatsApp chat with Mohamed Galal with your items ready — just press send. Availability and final price are confirmed in the chat.",
        passwordMin8: "At least 8 characters",
        emailField: "Email",
        usernamePlaceholder: "Your name",
        phonePlaceholder: "01xxxxxxxxx",
        registerSuccess: "Account created! Now log in.",
        passwordsMismatch: "Passwords do not match",
    },
    ar: {
        home: "الرئيسية",
        laptops: "اللابتوب",
        pcs: "الكمبيوتر وقطعه",
        contact: "اتصل بنا",
        searchPlaceholder: "ابحث عن الموديل...",
        viewDetails: "عرض التفاصيل",
        price: "السعر",
        egp: "جم",
        specifications: "المواصفات",
        relatedProducts: "منتجات ذات صلة",
        contactCompany: "تواصل مع الشركة",
        copyright: "© 2026 Hi-sense. جميع الحقوق محفوظة.",
        categories: "التصنيفات",
        all: "الكل",
        brand: "الماركة",

        // Home Page
        heroBadge: "لابتوبات وقطع كمبيوتر مستعملة — مصر الجديدة، القاهرة",
        heroTitle: "Hi-sense",
        heroDesc: "لابتوبات وقطع كمبيوتر مستعملة بأسعار محدثة من الكتالوج مباشرة.",
        browseLaptops: "تصفح اللابتوبات",
        pcParts: "قطع الكمبيوتر",
        statsProducts: "المنتجات المدرجة",
        statsCustomers: "العملاء السعداء",
        statsTested: "الأجهزة المفحوصة",
        statsUpdates: "تحديثات الأسعار",
        whatWeOffer: "ما نقدمه",
        browseCategories: "تصفح التصنيفات",
        browseCategoriesDesc: "ابحث عن اللابتوب أو قطعة الكمبيوتر المناسبة لاحتياجاتك وميزانيتك.",
        laptopBrandList: "إتش بي، ديل، لينوفو، إيسر، أسوس والمزيد",
        pcPartList: "رامات، هاردات، شاشات والمزيد",
        shopNow: "تسوق الآن",
        whyHisense: "لماذا Hi-sense",
        whyChooseUs: "لماذا تختارنا؟",
        whyChooseUsDesc: "نحن ملتزمون بتقديم أفضل تجربة لعملائنا في كل مرة.",
        featuresQualityTitle: "اسأل عن حالة الجهاز",
        featuresQualityDesc: "اسألنا عن حالة أي جهاز قبل ما تشتري.",
        featuresPriceTitle: "أفضل الأسعار",
        featuresPriceDesc: "السعر اللي شايفه في الكتالوج هو السعر اللي هنقولهولك.",
        featuresDailyTitle: "تحديثات يومية",
        featuresDailyDesc: "الكتالوج بيتحدث كل ما يوصل جديد.",
        featuresTrustTitle: "زورنا أو كلمنا",
        featuresTrustDesc: "زورنا في مصر الجديدة أو كلمنا على فيسبوك.",
        ctaTitle: "هل أنت مستعد لاختيار جهازك القادم؟",
        ctaDesc: "تصفح كتالوج المنتجات الكامل واحصل على أفضل العروض اليوم.",
        viewAllLaptops: "عرض جميع اللابتوبات",

        // Footer
        footerDesc: "لابتوبات وقطع كمبيوتر مستعملة في مصر الجديدة، القاهرة.",
        footerBrowse: "تصفح",
        footerContact: "معلومات الاتصال",
        footerAddress: "القاهرة، مصر",

        // Contact Page
        contactSubtitle: "نحن هنا لمساعدتك في العثور على أفضل جهاز لابتوب أو قطعة كمبيوتر تناسب احتياجاتك.",
        generalManager: "المدير العام",
        phone1: "أحمد - هاتف 1",
        phone2: "أحمد - هاتف 2",
        karem: "كريم",
        mallPhone: "تليفون المول",
        whatsappManager: "واتساب محمد جلال",
        whatsappAhmed: "واتساب أحمد",
        whatsappKarem: "واتساب كريم",
        location: "الموقع",

        // PC Subcategories
        'hdd-ssd': "هارديسك ووسائط تخزين",
        'monitors': "الشاشات",
        'mice-keyboards': "الماوس ولوحة المفاتيح",
        'ram': "الرامات",
        'graphics': "كروت الشاشة",
        'desktops': "أجهزة كمبيوتر كاملة",
        'accessories': "إكسسوارات ومستلزمات",

        // Grids & Confirm Delete Dialog
        addDevice: "إضافة جهاز",
        confirmDelete: "تأكيد الحذف",
        confirmDeleteMsg: "هل أنت متأكد من رغبتك في حذف",
        cancel: "إلغاء",
        delete: "حذف",
        noProducts: "لم يتم العثور على منتجات تطابق بحثك.",

        // Add / Edit Modal
        addNewDevice: "إضافة جهاز جديد",
        editDevice: "تعديل الجهاز",
        fillDetails: "يرجى ملء تفاصيل الجهاز أدناه",
        modifyDetails: "تعديل بيانات هذا المنتج",
        categoryLabel: "الفئة *",
        sectionLabel: "القسم *",
        brandLabel: "الماركة *",
        modelLabel: "الموديل *",
        specsLabel: "المواصفات *",
        priceLabel: "السعر (جنيه مصري) *",
        saveChanges: "حفظ التغييرات",
        saving: "جاري الحفظ...",

        // Auth UI & Extras
        admin: "لوحة التحكم",
        login: "تسجيل الدخول",
        register: "إنشاء حساب",
        logout: "تسجيل الخروج",
        hi: "مرحباً",
        adminPanel: "لوحة التحكم",

        // Footer & Social
        followUs: "تابعنا",
        footerSocialDesc: "الجديد وتحديثات الأسعار على صفحتنا في فيسبوك.",
        visitFacebook: "صفحتنا على فيسبوك",

        // Contact Page Extra
        mohamedGalal: "محمد جلال",
        address: "٥٠ شارع الخليفة المأمون، منشية البكري، مصر الجديدة، القاهرة",

        // ProductCard & Grids Extra
        edit: "تعديل",
        actionCannotBeUndone: "لا يمكن التراجع عن هذا الإجراء.",

        // Login & Register Pages
        welcomeBack: "مرحباً بعودتك",
        signInDesc: "سجل دخولك لحساب Hi-sense",
        dontHaveAccount: "ليس لديك حساب؟",
        createOne: "أنشئ حساباً جديداً",
        adminDefault: "الحساب التجريبي للمشرف:",
        createAccount: "إنشاء حساب جديد",
        joinHisense: "انضم إلى Hi-sense لتصفح منتجاتنا",
        fullName: "الاسم الكامل",
        phoneField: "رقم الهاتف",
        confirmPassword: "تأكيد كلمة المرور",
        fullNamePlaceholder: "الاسم بالكامل",
        passwordPlaceholder: "كلمة المرور",
        confirmPasswordPlaceholder: "أعد كتابة كلمة المرور",
        alreadyHaveAccount: "هل لديك حساب بالفعل؟",
        signIn: "تسجيل الدخول",
        featured: "لابتوبات مميزة",
        availableNow: "المتوفر دلوقتي",
        loading: "جاري التحميل...",
        loadError: "معرفناش نحمل المنتجات. حاول تاني.",
        retry: "حاول تاني",
        callUs: "اتصل بينا",
        whatsapp: "واتساب",
        sortPriceAsc: "السعر: من الأقل",
        sortPriceDesc: "السعر: من الأعلى",
        sortDefault: "الترتيب الافتراضي",
        results: "نتيجة",
        addToCart: "أضف للسلة",
        addAnother: "أضف واحد كمان",
        addedToCart: "اتضاف للسلة",
        loginToBuy: "سجل دخول للشراء",
        cart: "سلة الشراء",
        cartEmpty: "سلتك فاضية",
        cartEmptyDesc: "ضيف لابتوب أو قطعة كمبيوتر وهتظهر هنا.",
        cartLoginPrompt: "سجل دخولك عشان تشوف سلتك وتشتري عبر واتساب.",
        clearCart: "فضّي السلة",
        removeFromCart: "شيل",
        subtotal: "الإجمالي",
        checkoutWhatsApp: "شراء عبر واتساب",
        checkoutWhatsAppNote: "هيفتح محادثة واتساب مع محمد جلال والحاجات اللي اخترتها جاهزة — دوس إرسال بس. التوفر والسعر النهائي بيتأكدوا في المحادثة.",
        passwordMin8: "على الأقل 8 حروف",
        emailField: "الإيميل",
        usernamePlaceholder: "اسمك",
        phonePlaceholder: "01xxxxxxxxx",
        registerSuccess: "اتعمل الحساب! سجل دخولك دلوقتي.",
        passwordsMismatch: "كلمتا المرور مش زي بعض",
    }
};

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
    const [language, setLanguage] = useState<Language>('ar');

    useEffect(() => {
        // Persist language preference
        const storedLang = localStorage.getItem('language') as Language;
        if (storedLang === 'ar' || storedLang === 'en') {
            // Syncing React state from localStorage (external system) on mount.
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setLanguage(storedLang);
            document.documentElement.dir = storedLang === 'ar' ? 'rtl' : 'ltr';
            document.documentElement.lang = storedLang;
        }
    }, []);

    const handleSetLanguage = (lang: Language) => {
        setLanguage(lang);
        localStorage.setItem('language', lang);
        document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
        document.documentElement.lang = lang;
    };

    const t = (key: string) => {
        // @ts-expect-error: handling dynamic keys safely
        return translations[language][key] || key;
    };

    const isRTL = language === 'ar';

    return (
        <LanguageContext.Provider value={{ language, setLanguage: handleSetLanguage, t, isRTL }}>
            {children}
        </LanguageContext.Provider>
    );
}

export function useLanguage() {
    const context = useContext(LanguageContext);
    if (context === undefined) {
        throw new Error('useLanguage must be used within a LanguageProvider');
    }
    return context;
}
