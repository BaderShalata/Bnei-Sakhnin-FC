import type {MultiLangValue} from "../../seedUtils";

interface AlternativeName {
    ara: string[];
    eng: string[];
}

interface Area {
    name: MultiLangValue;
    alternativeName?: MultiLangValue;
    additionalData?: MultiLangValue;
    boundingBox?: [];
    hasc?: string | null;
    subAdministrative?: SubAdministrative[];
}

export interface SubAdministrative {
    childDivisionTypeKey: string;
    name: MultiLangValue;
    fromDate?: string | null;
    throughDate?: string | null;
    areas?: Area[];
}

interface Country {
    name: MultiLangValue;
    alternativeName?: AlternativeName;
    mainLanguage?: string;
    otherLanguages?: string[];
    blackList?: string[];
    alpha2Code: string;
    alpha3Code: string;
    numberCode: string;
    phonePrefix: string;
    primaryCurrencies?: string[];
    subAdministrative?: SubAdministrative[]; // Optional since it may not be present for all countries
}

export const countries: Country[] = [
    {
        "name": {
            "ara": "زيمبابوي",
            "eng": "Zimbabwe"
        },
        "alpha2Code": "ZW",
        "alpha3Code": "ZWE",
        "numberCode": "716",
        "phonePrefix": "+263",
        "primaryCurrencies": ["ZWL"],
        "subAdministrative": [
            {
                "childDivisionTypeKey": "province",
                "name": {
                    "ara": "المحافظات",
                    "eng": "Provinces"
                },
                "fromDate": null,
                "throughDate": null,
                "areas": [
                    {"name": {"ara": "مانيكالاند", "eng": "Manicaland"}},
                    {"name": {"ara": "ماشونالاند الشرقية", "eng": "Mashonaland East"}},
                    {"name": {"ara": "ماشونالاند الغربية", "eng": "Mashonaland West"}},
                    {"name": {"ara": "ماشونالاند الوسطى", "eng": "Mashonaland Central"}},
                    {"name": {"ara": "ماتابيليلاند الشمالية", "eng": "Matabeleland North"}},
                    {"name": {"ara": "ماتابيليلاند الجنوبية", "eng": "Matabeleland South"}},
                    {"name": {"ara": "ماسفينغو", "eng": "Masvingo"}},
                    {"name": {"ara": "ميدلاندز", "eng": "Midlands"}},
                    {"name": {"ara": "بولاوايو", "eng": "Bulawayo"}},
                    {"name": {"ara": "هراري", "eng": "Harare"}}
                ]
            }
        ]
    },
    {
        "name": {
            "ara": "زامبيا",
            "eng": "Zambia"
        },
        "alpha2Code": "ZM",
        "alpha3Code": "ZMB",
        "numberCode": "894",
        "phonePrefix": "+260",
        "primaryCurrencies": ["ZMW"],
        "subAdministrative": [
            {
                "childDivisionTypeKey": "province",
                "name": {
                    "ara": "المقاطعات (منذ الاستقلال في 1964)",
                    "eng": "Provinces (Since Independence in 1964)"
                },
                "fromDate": "1964-10-24",
                "throughDate": null,
                "areas": [
                    {"name": {"ara": "وسط", "eng": "Central"}},
                    {"name": {"ara": "كوبرابيلت", "eng": "Copperbelt"}},
                    {"name": {"ara": "الشرقية", "eng": "Eastern"}},
                    {"name": {"ara": "لوابولا", "eng": "Luapula"}},
                    {"name": {"ara": "لوساكا", "eng": "Lusaka"}},
                    {"name": {"ara": "الشمالية", "eng": "Northern"}},
                    {"name": {"ara": "شمال غرب", "eng": "North-Western"}},
                    {"name": {"ara": "جنوب", "eng": "Southern"}},
                    {"name": {"ara": "غرب", "eng": "Western"}},
                    {"name": {"ara": "موشي", "eng": "Muchinga"}} // Muchinga was created later
                ]
            }
        ]
    },
    {
        "name": {
            "ara": "جنوب أفريقيا",
            "eng": "South Africa"
        },
        "alpha2Code": "ZA",
        "alpha3Code": "ZAF",
        "numberCode": "710",
        "phonePrefix": "+27",
        "primaryCurrencies": ["ZAR"],
        "subAdministrative": [
            {
                "childDivisionTypeKey": "province",
                "name": {
                    "ara": "المقاطعات (منذ الديمقراطية في 1994)",
                    "eng": "Provinces (Since Democracy in 1994)"
                },
                "fromDate": "1994-04-27",
                "throughDate": null,
                "areas": [
                    {"name": {"ara": "غوتينغ", "eng": "Gauteng"}},
                    {"name": {"ara": "كوازولو ناتال", "eng": "KwaZulu-Natal"}},
                    {"name": {"ara": "الكاب الغربي", "eng": "Western Cape"}},
                    {"name": {"ara": "ليمبوبو", "eng": "Limpopo"}},
                    {"name": {"ara": "مبومالانغا", "eng": "Mpumalanga"}},
                    {"name": {"ara": "شمال الكيب", "eng": "Northern Cape"}},
                    {"name": {"ara": "الكيب الشرقي", "eng": "Eastern Cape"}},
                    {"name": {"ara": "فري ستيت", "eng": "Free State"}},
                    {"name": {"ara": "الشمال الغرب", "eng": "North West"}}
                ]
            }
        ]
    },
    {
        "name": {
            "ara": "مايوت",
            "eng": "Mayotte"
        },
        "alpha2Code": "YT",
        "alpha3Code": "MYT",
        "numberCode": "175",
        "phonePrefix": "+262",
        "primaryCurrencies": ["EUR"],
        "mainLanguage": "fra",
        "otherLanguages": [],
        "subAdministrative": [
            {
                "childDivisionTypeKey": "commune",
                "name": {
                    "ara": "البلديات",
                    "eng": "Communes"
                },
                "fromDate": "1976-07-11", // Date of the administrative organization, can be modified
                "throughDate": null,
                "areas": [
                    {"name": {"ara": "مامودزو", "eng": "Mamoudzou"}},
                    {"name": {"ara": "دزاودزي", "eng": "Dzaoudzi"}},
                    {"name": {"ara": "بويني", "eng": "Bouéni"}},
                    {"name": {"ara": "كاني", "eng": "Kani-Kéli"}},
                    {"name": {"ara": "أكوجا", "eng": "Acoua"}},
                    {"name": {"ara": "باندربيل", "eng": "Bandraboua"}},
                    {"name": {"ara": "تسينجي", "eng": "Tsingoni"}},
                    {"name": {"ara": "متسامبورو", "eng": "M'Tsamboro"}},
                    {"name": {"ara": "باندري", "eng": "Bandrele"}},
                    {"name": {"ara": "سادا", "eng": "Sada"}},
                    {"name": {"ara": "شيرواني", "eng": "Chirongui"}},
                    {"name": {"ara": "متسانجاموجا", "eng": "Mtsangamouji"}},
                    {"name": {"ara": "أوانجومبو", "eng": "Ouangani"}},
                    {"name": {"ara": "ديمبيني", "eng": "Dembeni"}},
                    {"name": {"ara": "كواني", "eng": "Koungou"}}
                ]
            }
        ]
    },
    {
        "name": {
            "ara": "اليمن",
            "eng": "Yemen"
        },
        "alpha2Code": "YE",
        "alpha3Code": "YEM",
        "numberCode": "887",
        "phonePrefix": "+967",
        "primaryCurrencies": ["YER"],
        "mainLanguage": "ara", // ISO 639-1 code for Arabic
        "otherLanguages": [],
        "subAdministrative": [
            {
                "childDivisionTypeKey": "governorate",
                "name": {
                    "ara": "المحافظات",
                    "eng": "Governorates"
                },
                "fromDate": "1990-05-22", // Date of unification of Yemen, can be modified
                "throughDate": null,
                "areas": [
                    {"name": {"ara": "صنعاء", "eng": "Sana'a"}},
                    {"name": {"ara": "عدن", "eng": "Aden"}},
                    {"name": {"ara": "تعز", "eng": "Taiz"}},
                    {"name": {"ara": "الحديدة", "eng": "Al Hudaydah"}},
                    {"name": {"ara": "إب", "eng": "Ibb"}},
                    {"name": {"ara": "حجة", "eng": "Hajjah"}},
                    {"name": {"ara": "المحويت", "eng": "Al Mahwit"}},
                    {"name": {"ara": "ذمار", "eng": "Dhamar"}},
                    {"name": {"ara": "عمران", "eng": "Amran"}},
                    {"name": {"ara": "البيضاء", "eng": "Al Bayda"}},
                    {"name": {"ara": "مأرب", "eng": "Ma'rib"}},
                    {"name": {"ara": "صعدة", "eng": "Sa'dah"}},
                    {"name": {"ara": "لحج", "eng": "Lahij"}},
                    {"name": {"ara": "الجوف", "eng": "Al Jawf"}},
                    {"name": {"ara": "شبوة", "eng": "Shabwah"}},
                    {"name": {"ara": "حضرموت", "eng": "Hadramaut"}},
                    {"name": {"ara": "الضالع", "eng": "Al Dhale'e"}},
                    {"name": {"ara": "أبين", "eng": "Abyan"}},
                    {"name": {"ara": "ريمة", "eng": "Raymah"}},
                    {"name": {"ara": "المهرة", "eng": "Al Mahrah"}},
                    {"name": {"ara": "صنعاء القديمة", "eng": "Old Sana'a"}},
                    {"name": {"ara": "سقطرى", "eng": "Socotra"}}
                ]
            }
        ]
    },
    {
        "name": {
            "ara": "ساموا",
            "eng": "Samoa"
        },
        "alpha2Code": "WS",
        "alpha3Code": "WSM",
        "numberCode": "882",
        "phonePrefix": "+685",
        "primaryCurrencies": ["WST"],
        "mainLanguage": "smo",
        "otherLanguages": ["eng"],
        "subAdministrative": [
            {
                "childDivisionTypeKey": "district",
                "name": {
                    "ara": "المناطق",
                    "eng": "Districts"
                },
                "fromDate": "1962-01-01", // Date of independence from New Zealand
                "throughDate": null,
                "areas": [
                    {"name": {"ara": "آانا", "eng": "A'ana"}},
                    {"name": {"ara": "آيغا", "eng": "Aiga-i-le-Tai"}},
                    {"name": {"ara": "آتوا", "eng": "Atua"}},
                    {"name": {"ara": "فاليغا", "eng": "Fa'asaleleaga"}},
                    {"name": {"ara": "غاغا", "eng": "Gaga'emauga"}},
                    {"name": {"ara": "غاغايفوماوغا", "eng": "Gagaifomauga"}},
                    {"name": {"ara": "بالاولو", "eng": "Palauli"}},
                    {"name": {"ara": "ساتونو", "eng": "Satupa'itea"}},
                    {"name": {"ara": "تواماسينا", "eng": "Tuamasaga"}},
                    {"name": {"ara": "فايسيغانو", "eng": "Vaisigano"}}
                ]
            }
        ]
    },
    {
        "name": {
            "ara": "واليس وفوتونا",
            "eng": "Wallis and Futuna"
        },
        "alpha2Code": "WF",
        "alpha3Code": "WLF",
        "numberCode": "876",
        "phonePrefix": "+681",
        "primaryCurrencies": ["XPF"],
        "mainLanguage": "wls", // ISO 639-3 code for Wallisian
        "otherLanguages": ["fr"], // ISO 639-1 code for French
        "subAdministrative": [
            {
                "childDivisionTypeKey": "district",
                "name": {
                    "ara": "المناطق",
                    "eng": "Districts"
                },
                "fromDate": null,
                "throughDate": null,
                "areas": [
                    {"name": {"ara": "فوتونا", "eng": "Futuna"}},
                    {"name": {"ara": "ألوفي", "eng": "Alofi"}},
                    {"name": {"ara": "أوفيا", "eng": "Uvea"}}
                ]
            }
        ]
    },
    {
        "name": {
            "ara": "فانواتو",
            "eng": "Vanuatu"
        },
        "alpha2Code": "VU",
        "alpha3Code": "VUT",
        "numberCode": "548",
        "phonePrefix": "+678",
        "primaryCurrencies": ["VUV"],
        "mainLanguage": "bis", // ISO 639-3 code for Bislama
        "otherLanguages": ["eng", "fra"], // ISO 639-3 codes for English and French
        "subAdministrative": [
            {
                "childDivisionTypeKey": "province",
                "name": {
                    "ara": "المقاطعات",
                    "eng": "Provinces"
                },
                "fromDate": "1980-07-30",
                "throughDate": null,
                "areas": [
                    {"name": {"ara": "مالامبا", "eng": "Malampa"}},
                    {"name": {"ara": "بيناما", "eng": "Penama"}},
                    {"name": {"ara": "سانما", "eng": "Sanma"}},
                    {"name": {"ara": "شيفا", "eng": "Shefa"}},
                    {"name": {"ara": "تافيا", "eng": "Tafea"}},
                    {"name": {"ara": "توربا", "eng": "Torba"}}
                ]
            }
        ]
    },
    {
        "name": {
            "ara": "فيتنام",
            "eng": "Viet Nam"
        },
        "alpha2Code": "VN",
        "alpha3Code": "VNM",
        "numberCode": "704",
        "phonePrefix": "+84",
        "primaryCurrencies": ["VND"],
        "mainLanguage": "vie", // ISO 639-3 code for Vietnamese
        "otherLanguages": [], // No other official languages
        "subAdministrative": [
            {
                "childDivisionTypeKey": "province",
                "name": {
                    "ara": "الاستقلال عن فرنسا في 2 سبتمبر 1945",
                    "eng": "Independence from France on September 2, 1945"
                },
                "fromDate": "1945-09-02", // Date of independence from France
                "throughDate": null,
                "areas": [
                    {"name": {"ara": "أن جيانغ", "eng": "An Giang"}},
                    {"name": {"ara": "با ريا - فيونغ ثو", "eng": "Ba Ria - Vung Tau"}},
                    {"name": {"ara": "باك كان", "eng": "Bac Kan"}},

                    {"name": {"ara": "باك جيانغ", "eng": "Bac Giang"}},

                    {"name": {"ara": "باك ليو", "eng": "Bac Lieu"}},

                    {"name": {"ara": "باك نينه", "eng": "Bac Ninh"}},

                    {"name": {"ara": "بن تري", "eng": "Ben Tre"}},

                    {"name": {"ara": "بينه دونج", "eng": "Binh Dinh"}},

                    {"name": {"ara": "بينه دوانج", "eng": "Binh Duong"}},

                    {"name": {"ara": "بينه فوك", "eng": "Binh Phuoc"}},

                    {"name": {"ara": "بينه ثوان", "eng": "Binh Thuan"}},

                    {"name": {"ara": "كا ماو", "eng": "Ca Mau"}},

                    {"name": {"ara": "كاو بانج", "eng": "Cao Bang"}},

                    {"name": {"ara": "داك لاك", "eng": "Dak Lak"}},

                    {"name": {"ara": "داك نونج", "eng": "Dak Nong"}},

                    {"name": {"ara": "دين بينه", "eng": "Dien Bien"}},

                    {"name": {"ara": "دونج ناي", "eng": "Dong Nai"}},

                    {"name": {"ara": "دونج تاب", "eng": "Dong Thap"}},

                    {"name": {"ara": "جيا لاي", "eng": "Gia Lai"}},

                    {"name": {"ara": "ها جيانغ", "eng": "Ha Giang"}},

                    {"name": {"ara": "ها نام", "eng": "Ha Nam"}},

                    {"name": {"ara": "ها تينه", "eng": "Ha Tinh"}},

                    {"name": {"ara": "هاي دوونج", "eng": "Hai Duong"}},

                    {"name": {"ara": "هو بينه", "eng": "Hoa Binh"}},

                    {"name": {"ara": "هوي", "eng": "Thua Thien Hue"}},

                    {"name": {"ara": "هونغ ين", "eng": "Hung Yen"}},

                    {"name": {"ara": "خان هوا", "eng": "Khanh Hoa"}},

                    {"name": {"ara": "كين جيانغ", "eng": "Kien Giang"}},

                    {"name": {"ara": "كون توم", "eng": "Kon Tum"}},

                    {"name": {"ara": "لاو كاي", "eng": "Lao Cai"}},

                    {"name": {"ara": "لام دونج", "eng": "Lam Dong"}},

                    {"name": {"ara": "لانغ سون", "eng": "Lang Son"}},

                    {"name": {"ara": "لوك", "eng": "Long An"}},

                    {"name": {"ara": "نام دينه", "eng": "Nam Dinh"}},

                    {"name": {"ara": "نغي ان", "eng": "Nghe An"}},

                    {"name": {"ara": "نينه بينه", "eng": "Ninh Binh"}},

                    {"name": {"ara": "نينه ثوان", "eng": "Ninh Thuan"}},

                    {"name": {"ara": "فو ته", "eng": "Phu Tho"}},

                    {"name": {"ara": "فو ين", "eng": "Phu Yen"}},

                    {"name": {"ara": "كوانج بينه", "eng": "Quang Binh"}},

                    {"name": {"ara": "كوانج نام", "eng": "Quang Nam"}},

                    {"name": {"ara": "كوانج نغاي", "eng": "Quang Ngai"}},

                    {"name": {"ara": "كوانج نينه", "eng": "Quang Ninh"}},

                    {"name": {"ara": "كوانج تري", "eng": "Quang Tri"}},

                    {"name": {"ara": "سوك ترانج", "eng": "Soc Trang"}},

                    {"name": {"ara": "سون لا", "eng": "Son La"}},

                    {"name": {"ara": "تاي نين", "eng": "Tay Ninh"}},

                    {"name": {"ara": "تاي نجوين", "eng": "Thai Nguyen"}},

                    {"name": {"ara": "تهاي بينه", "eng": "Thai Binh"}},

                    {"name": {"ara": "ثانه هوا", "eng": "Thanh Hoa"}},

                    {"name": {"ara": "ثوا ثين", "eng": "Thua Thien-Hue"}},

                    {"name": {"ara": "تين جيانغ", "eng": "Tien Giang"}},

                    {"name": {"ara": "ترا فينه", "eng": "Tra Vinh"}},

                    {"name": {"ara": "توين كوانج", "eng": "Tuyen Quang"}},

                    {"name": {"ara": "فينه فوك", "eng": "Vinh Long"}},

                    {"name": {"ara": "فينه فوك", "eng": "Vinh Phuc"}},

                    {"name": {"ara": "ين باي", "eng": "Yen Bai"}}
                ]
            }
        ]
    },
    {
        "name": {
            "ara": "جزر العذراء الأمريكية",
            "eng": "Virgin Islands (U.S.)"
        },
        "alpha2Code": "VI",
        "alpha3Code": "VIR",
        "numberCode": "850",
        "phonePrefix": "+1 340",
        "primaryCurrencies": ["USD"],
        "mainLanguage": "eng", // ISO 639-3 code for English
        "otherLanguages": ["spa"], // ISO 639-3 code for Spanish
        "subAdministrative": [
            {
                "childDivisionTypeKey": "district",
                "name": {
                    "ara": "المناطق",
                    "eng": "Districts"
                },
                "areas": [
                    {"name": {"ara": "سانت كروا", "eng": "Saint Croix"}},
                    {"name": {"ara": "سانت جون", "eng": "Saint John"}},
                    {"name": {"ara": "سانت توماس", "eng": "Saint Thomas"}}
                ]
            }
        ]
    },
    {
        "name": {
            "ara": "جزر العذراء البريطانية",
            "eng": "Virgin Islands (British)"
        },
        "alpha2Code": "VG",
        "alpha3Code": "VGB",
        "numberCode": "092",
        "phonePrefix": "+1 284",
        "primaryCurrencies": ["USD"],
        "mainLanguage": "eng", // ISO 639-3 code for English
        "otherLanguages": [], // No other official languages
        "subAdministrative": [
            {
                "childDivisionTypeKey": "district",
                "name": {
                    "ara": "المناطق",
                    "eng": "Districts"
                },
                "areas": [
                    {"name": {"ara": "تورتولا", "eng": "Tortola"}},
                    {"name": {"ara": "أنغيلا", "eng": "Anegada"}},
                    {"name": {"ara": "فيرجن غوردا", "eng": "Virgin Gorda"}},
                    {"name": {"ara": "جوست فان دايك", "eng": "Jost Van Dyke"}}
                ]
            }
        ]
    },
    {
        "name": {
            "ara": "فنزويلا",
            "eng": "Venezuela (Bolivarian Republic of)"
        },
        "alpha2Code": "VE",
        "alpha3Code": "VEN",
        "numberCode": "862",
        "phonePrefix": "+58",
        "primaryCurrencies": ["VES"],
        "mainLanguage": "spa", // ISO 639-3 code for Spanish
        "otherLanguages": [],
        "subAdministrative": [
            {
                "childDivisionTypeKey": "state",
                "name": {
                    "ara": "الولايات",
                    "eng": "States"
                },
                "areas": [
                    {"name": {"ara": "أمازوناس", "eng": "Amazonas"}},
                    {"name": {"ara": "أنزواتيغي", "eng": "Anzoátegui"}},
                    {"name": {"ara": "أبور", "eng": "Apure"}},
                    {"name": {"ara": "أروا", "eng": "Aragua"}},
                    {"name": {"ara": "باريناس", "eng": "Barinas"}},
                    {"name": {"ara": "بوليفار", "eng": "Bolívar"}},
                    {"name": {"ara": "كارابوبو", "eng": "Carabobo"}},
                    {"name": {"ara": "كوخيدس", "eng": "Cojedes"}},
                    {"name": {"ara": "دلتا أماكورو", "eng": "Delta Amacuro"}},
                    {"name": {"ara": "فالكون", "eng": "Falcón"}},
                    {"name": {"ara": "غواريكو", "eng": "Guárico"}},
                    {"name": {"ara": "لارا", "eng": "Lara"}},
                    {"name": {"ara": "ميراندا", "eng": "Miranda"}},
                    {"name": {"ara": "موناغاس", "eng": "Monagas"}},
                    {"name": {"ara": "نويفا إسبارتا", "eng": "Nueva Esparta"}},
                    {"name": {"ara": "بورتوغيسا", "eng": "Portuguesa"}},
                    {"name": {"ara": "سوكري", "eng": "Sucre"}},
                    {"name": {"ara": "تشيري", "eng": "Táchira"}},
                    {"name": {"ara": "تروخيو", "eng": "Trujillo"}},
                    {"name": {"ara": "فارغاس", "eng": "Vargas"}},
                    {"name": {"ara": "ياراكوي", "eng": "Yaracuy"}},
                    {"name": {"ara": "زوليا", "eng": "Zulia"}},
                    {"name": {"ara": "كابيتال ديستريكت", "eng": "Capital District"}}
                ]
            }
        ]
    },
    {
        "name": {
            "ara": "سانت فينسنت والغرينادين",
            "eng": "Saint Vincent and the Grenadines"
        },
        "alpha2Code": "VC",
        "alpha3Code": "VCT",
        "numberCode": "670",
        "phonePrefix": "+1 784",
        "primaryCurrencies": ["XCD"],
        "mainLanguage": "eng", // ISO 639-3 code for English
        "otherLanguages": [],
        "subAdministrative": [] // No sub-administrative divisions
    },
    {
        "name": {
            "ara": "الكرسي الرسولي",
            "eng": "Holy See (the)"
        },
        "alpha2Code": "VA",
        "alpha3Code": "VAT",
        "numberCode": "336",
        "phonePrefix": "+379",
        "primaryCurrencies": ["EUR"],
        "mainLanguage": "lat", // ISO 639-3 code for Latin
        "otherLanguages": ["ita"], // ISO 639-3 code for Italian
        "subAdministrative": [] // No sub-administrative divisions
    },
    {
        "name": {
            "ara": "أوزبكستان",
            "eng": "Uzbekistan"
        },
        "alpha2Code": "UZ",
        "alpha3Code": "UZB",
        "numberCode": "860",
        "phonePrefix": "+998",
        "primaryCurrencies": ["UZS"],
        "mainLanguage": "uzb",
        "otherLanguages": ["rus", "taj", "kaz"],
        "subAdministrative": [
            {
                "childDivisionTypeKey": "region",
                "name": {
                    "ara": "تقسيمة امارات ومناطق اوزبكستان",
                    "eng": "Regions of Uzbekistan"
                },
                "areas": [
                    {"name": {"ara": "انديجان", "eng": "Andijan"}},
                    {"name": {"ara": "بخارى", "eng": "Bukhara"}},
                    {"name": {"ara": "فرغانة", "eng": "Fergana"}},
                    {"name": {"ara": "جيزاخ", "eng": "Jizzakh"}},
                    {"name": {"ara": "خورزم", "eng": "Khorezm"}},
                    {"name": {"ara": "نمنغان", "eng": "Namangan"}},
                    {"name": {"ara": "نوكوس", "eng": "Nukus"}},
                    {"name": {"ara": "نافوي", "eng": "Navoiy"}},
                    {"name": {"ara": "قاشقاداريا", "eng": "Qashqadaryo"}},
                    {"name": {"ara": "سامرقند", "eng": "Samarkand"}},
                    {"name": {"ara": "سردارية", "eng": "Sirdaryo"}},
                    {"name": {"ara": "سورخنداريا", "eng": "Surkhandarya"}},
                    {"name": {"ara": "طشقند", "eng": "Tashkent"}},
                    {"name": {"ara": "قرقل باغستان", "eng": "Karakalpakstan"}}
                ]
            }
        ]
    },
    {
        "name": {
            "ara": "أوروغواي",
            "eng": "Uruguay"
        },
        "alpha2Code": "UY",
        "alpha3Code": "URY",
        "numberCode": "858",
        "phonePrefix": "+598",
        "primaryCurrencies": ["UYU"],
        "mainLanguage": "spa",
        "otherLanguages": ["por", "eng"],
        "subAdministrative": [
            {
                "childDivisionTypeKey": "department",
                "name": {
                    "ara": "الأقسام",
                    "eng": "Departments"
                },
                "areas": [
                    {"name": {"ara": "مونتيفيديو", "eng": "Montevideo"}},
                    {"name": {"ara": "سيرانو", "eng": "Cerro Largo"}},
                    {"name": {"ara": "ريفيرا", "eng": "Rivera"}},
                    {"name": {"ara": "روتشا", "eng": "Rocha"}},
                    {"name": {"ara": "سوريانو", "eng": "Soriano"}},
                    {"name": {"ara": "ترينتا و تريس", "eng": "Treinta y Tres"}},
                    {"name": {"ara": "تاكواريمبو", "eng": "Tacuarembó"}},
                    {"name": {"ara": "سالتو", "eng": "Salto"}},
                    {"name": {"ara": "ريو نيغرو", "eng": "Río Negro"}},
                    {"name": {"ara": "بايساندو", "eng": "Paysandú"}},
                    {"name": {"ara": "مالدونادو", "eng": "Maldonado"}},
                    {"name": {"ara": "لاواليا", "eng": "Lavalleja"}},
                    {"name": {"ara": "كولونيا", "eng": "Colonia"}},
                    {"name": {"ara": "كانيلونيس", "eng": "Canelones"}},
                    {"name": {"ara": "كيركو", "eng": "Cerro"}},
                    {"name": {"ara": "دورازنو", "eng": "Durazno"}},
                    {"name": {"ara": "فلوريدا", "eng": "Florida"}},
                    {"name": {"ara": "فلوريس", "eng": "Flores"}},
                    {"name": {"ara": "أرتيغاس", "eng": "Artigas"}}
                ]
            }
        ]
    },
    {
        "name": {
            "ara": "الولايات المتحدة الأمريكية",
            "eng": "United States of America (the)"
        },
        "alternativeName": {
            "ara": ["أمريكا"],
            "eng": ["America"]
        },
        "alpha2Code": "US",
        "alpha3Code": "USA",
        "numberCode": "840",
        "phonePrefix": "+1",
        "primaryCurrencies": ["USD"],
        "mainLanguage": "eng", // please fill this
        "otherLanguages": [], // please fill this
        "subAdministrative": [
            {
                "childDivisionTypeKey": "state",
                "name": {
                    "ara": "تقسيمة الإستقلال - 1776",
                    "eng": "Division of the Independence - 1776"
                },
                "fromDate": "1776-01-01",
                "throughDate": null,
                "areas": [
                    {
                        "name": {
                            "ara": "كاليفورنيا",
                            "eng": "California"
                        },
                        "hasc": "US-CA",
                        "subAdministrative": [
                            {
                                "childDivisionTypeKey": "county",
                                "name": {
                                    "ara": "مقاطعات كاليفورنيا",
                                    "eng": "Counties in California"
                                },
                                "fromDate": null,
                                "throughDate": null,
                                "areas": [
                                    {"name": {"ara": "ألاميدا", "eng": "Alameda"}, "hasc": "US-CA-AL"},
                                    {"name": {"ara": "ألباين", "eng": "Alpine"}, "hasc": "US-CA-AP"},
                                    {"name": {"ara": "أمادور", "eng": "Amador"}, "hasc": "US-CA-AM"},
                                    {"name": {"ara": "بيوت", "eng": "Butte"}, "hasc": "US-CA-BU"},
                                    {"name": {"ara": "كالافيراس", "eng": "Calaveras"}, "hasc": "US-CA-CA"},
                                    {"name": {"ara": "كولوسا", "eng": "Colusa"}, "hasc": "US-CA-CO"},
                                    {"name": {"ara": "كونترا كوستا", "eng": "Contra Costa"}, "hasc": "US-CA-CC"},
                                    {"name": {"ara": "دل نورت", "eng": "Del Norte"}, "hasc": "US-CA-DN"},
                                    {"name": {"ara": "إل دورادو", "eng": "El Dorado"}, "hasc": "US-CA-ED"},
                                    {"name": {"ara": "فريسنو", "eng": "Fresno"}, "hasc": "US-CA-FR"},
                                    {"name": {"ara": "جلين", "eng": "Glenn"}, "hasc": "US-CA-GL"},
                                    {"name": {"ara": "همبولدت", "eng": "Humboldt"}, "hasc": "US-CA-HU"},
                                    {"name": {"ara": "إمبيريال", "eng": "Imperial"}, "hasc": "US-CA-IM"},
                                    {"name": {"ara": "إنيو", "eng": "Inyo"}, "hasc": "US-CA-IN"},
                                    {"name": {"ara": "كيرن", "eng": "Kern"}, "hasc": "US-CA-KE"},
                                    {"name": {"ara": "كينجس", "eng": "Kings"}, "hasc": "US-CA-KI"},
                                    {"name": {"ara": "لايك", "eng": "Lake"}, "hasc": "US-CA-LA"},
                                    {"name": {"ara": "لاسين", "eng": "Lassen"}, "hasc": "US-CA-LS"},
                                    {"name": {"ara": "لوس أنجلوس", "eng": "Los Angeles"}, "hasc": "US-CA-LA"},
                                    {"name": {"ara": "ماديرا", "eng": "Madera"}, "hasc": "US-CA-MA"},
                                    {"name": {"ara": "مارين", "eng": "Marin"}, "hasc": "US-CA-MR"},
                                    {"name": {"ara": "ماريبوسا", "eng": "Mariposa"}, "hasc": "US-CA-MP"},
                                    {"name": {"ara": "مندوسينو", "eng": "Mendocino"}, "hasc": "US-CA-ME"},
                                    {"name": {"ara": "ميرسيد", "eng": "Merced"}, "hasc": "US-CA-MC"},
                                    {"name": {"ara": "مودوك", "eng": "Modoc"}, "hasc": "US-CA-MO"},
                                    {"name": {"ara": "مونو", "eng": "Mono"}, "hasc": "US-CA-MN"},
                                    {"name": {"ara": "مونتيري", "eng": "Monterey"}, "hasc": "US-CA-MT"},
                                    {"name": {"ara": "نابا", "eng": "Napa"}, "hasc": "US-CA-NA"},
                                    {"name": {"ara": "نيفادا", "eng": "Nevada"}, "hasc": "US-CA-NE"},
                                    {"name": {"ara": "أورانج", "eng": "Orange"}, "hasc": "US-CA-OR"},
                                    {"name": {"ara": "بلاسير", "eng": "Placer"}, "hasc": "US-CA-PL"},
                                    {"name": {"ara": "بلوماس", "eng": "Plumas"}, "hasc": "US-CA-PU"},
                                    {"name": {"ara": "ريفرسايد", "eng": "Riverside"}, "hasc": "US-CA-RV"},
                                    {"name": {"ara": "ساكرامنتو", "eng": "Sacramento"}, "hasc": "US-CA-SA"},
                                    {"name": {"ara": "سان برناردينو", "eng": "San Bernardino"}, "hasc": "US-CA-SB"},
                                    {"name": {"ara": "سان دييغو", "eng": "San Diego"}, "hasc": "US-CA-SD"},
                                    {"name": {"ara": "سان فرانسيسكو", "eng": "San Francisco"}, "hasc": "US-CA-SF"},
                                    {"name": {"ara": "سان خواكين", "eng": "San Joaquin"}, "hasc": "US-CA-SJ"},
                                    {"name": {"ara": "سان لويس أوبيسبو", "eng": "San Luis Obispo"}, "hasc": "US-CA-SL"},
                                    {"name": {"ara": "سان ماتيو", "eng": "San Mateo"}, "hasc": "US-CA-SM"},
                                    {"name": {"ara": "سانتا باربارا", "eng": "Santa Barbara"}, "hasc": "US-CA-SB"},
                                    {"name": {"ara": "سانتا كلارا", "eng": "Santa Clara"}, "hasc": "US-CA-SC"},
                                    {"name": {"ara": "سانتا كروز", "eng": "Santa Cruz"}, "hasc": "US-CA-SZ"},
                                    {"name": {"ara": "شاستا", "eng": "Shasta"}, "hasc": "US-CA-SH"},
                                    {"name": {"ara": "سيرا", "eng": "Sierra"}, "hasc": "US-CA-SR"},
                                    {"name": {"ara": "سيسكيو", "eng": "Siskiyou"}, "hasc": "US-CA-SK"},
                                    {"name": {"ara": "سولانو", "eng": "Solano"}, "hasc": "US-CA-SO"},
                                    {"name": {"ara": "سونوما", "eng": "Sonoma"}, "hasc": "US-CA-SO"},
                                    {"name": {"ara": "ستانيسلاوس", "eng": "Stanislaus"}, "hasc": "US-CA-ST"},
                                    {"name": {"ara": "سوتر", "eng": "Sutter"}, "hasc": "US-CA-SU"},
                                    {"name": {"ara": "تهاما", "eng": "Tehama"}, "hasc": "US-CA-TE"},
                                    {"name": {"ara": "ترينيتي", "eng": "Trinity"}, "hasc": "US-CA-TR"},
                                    {"name": {"ara": "تولار", "eng": "Tulare"}, "hasc": "US-CA-TU"},
                                    {"name": {"ara": "توولومني", "eng": "Tuolumne"}, "hasc": "US-CA-TM"},
                                    {"name": {"ara": "فنتورا", "eng": "Ventura"}, "hasc": "US-CA-VE"},
                                    {"name": {"ara": "يولا", "eng": "Yolo"}, "hasc": "US-CA-YO"},
                                    {"name": {"ara": "يوبا", "eng": "Yuba"}, "hasc": "US-CA-YU"}
                                ]
                            }
                        ]
                    },
                    {
                        "name": {
                            "ara": "تكساس",
                            "eng": "Texas"
                        },
                        "hasc": "US-TX"
                    },
                    {
                        "name": {
                            "ara": "فلوريدا",
                            "eng": "Florida"
                        },
                        "hasc": "US-FL"
                    },
                    {
                        "name": {
                            "ara": "نيويورك",
                            "eng": "New York"
                        },
                        "hasc": "US-NY"
                    },
                    {
                        "name": {
                            "ara": "إلينوي",
                            "eng": "Illinois"
                        },
                        "hasc": "US-IL"
                    },
                    {
                        "name": {
                            "ara": "بنسلفانيا",
                            "eng": "Pennsylvania"
                        },
                        "hasc": "US-PA"
                    },
                    {
                        "name": {
                            "ara": "أوهايو",
                            "eng": "Ohio"
                        },
                        "hasc": "US-OH"
                    },
                    {
                        "name": {
                            "ara": "جورجيا",
                            "eng": "Georgia"
                        },
                        "hasc": "US-GA"
                    },
                    {
                        "name": {
                            "ara": "نورث كارولينا",
                            "eng": "North Carolina"
                        },
                        "hasc": "US-NC"
                    },
                    {
                        "name": {
                            "ara": "ميتشيغان",
                            "eng": "Michigan"
                        },
                        "hasc": "US-MI"
                    },
                    {
                        "name": {
                            "ara": "نيوجيرسي",
                            "eng": "New Jersey"
                        },
                        "hasc": "US-NJ"
                    },
                    {
                        "name": {
                            "ara": "فيرجينيا",
                            "eng": "Virginia"
                        },
                        "hasc": "US-VA"
                    },
                    {
                        "name": {
                            "ara": "واشنطن",
                            "eng": "Washington"
                        },
                        "hasc": "US-WA"
                    },
                    {
                        "name": {
                            "ara": "أريزونا",
                            "eng": "Arizona"
                        },
                        "hasc": "US-AZ"
                    },
                    {
                        "name": {
                            "ara": "ماساتشوستس",
                            "eng": "Massachusetts"
                        },
                        "hasc": "US-MA"
                    },
                    {
                        "name": {
                            "ara": "تينيسي",
                            "eng": "Tennessee"
                        },
                        "hasc": "US-TN"
                    },
                    {
                        "name": {
                            "ara": "إنديانا",
                            "eng": "Indiana"
                        },
                        "hasc": "US-IN"
                    },
                    {
                        "name": {
                            "ara": "ميزوري",
                            "eng": "Missouri"
                        },
                        "hasc": "US-MO"
                    },
                    {
                        "name": {
                            "ara": "ماريلاند",
                            "eng": "Maryland"
                        },
                        "hasc": "US-MD"
                    },
                    {
                        "name": {
                            "ara": "ويسكونسن",
                            "eng": "Wisconsin"
                        },
                        "hasc": "US-WI"
                    },
                    {
                        "name": {
                            "ara": "مينيسوتا",
                            "eng": "Minnesota"
                        },
                        "hasc": "US-MN"
                    },
                    {
                        "name": {
                            "ara": "كولورادو",
                            "eng": "Colorado"
                        },
                        "hasc": "US-CO"
                    },
                    {
                        "name": {
                            "ara": "ألاباما",
                            "eng": "Alabama"
                        },
                        "hasc": "US-AL"
                    },
                    {
                        "name": {
                            "ara": "جنوب كارولينا",
                            "eng": "South Carolina"
                        },
                        "hasc": "US-SC"
                    },
                    {
                        "name": {
                            "ara": "لويزيانا",
                            "eng": "Louisiana"
                        },
                        "hasc": "US-LA",
                        "subAdministrative": [
                            {
                                "childDivisionTypeKey": "parish",
                                "name": {
                                    "ara": "الأبرشيات في لويزيانا",
                                    "eng": "Parishes in Louisiana"
                                },
                                "fromDate": null,
                                "throughDate": null,
                                "areas": [
                                    {"name": {"ara": "أكاديا", "eng": "Acadia"}, "hasc": "US-LA-AC"},
                                    {"name": {"ara": "ألين", "eng": "Allen"}, "hasc": "US-LA-AL"},
                                    {"name": {"ara": "أشلاند", "eng": "Ascension"}, "hasc": "US-LA-AS"},
                                    {"name": {"ara": "أسومبشن", "eng": "Assumption"}, "hasc": "US-LA-AU"},
                                    {"name": {"ara": "أفويليس", "eng": "Avoyelles"}, "hasc": "US-LA-AV"},
                                    {"name": {"ara": "بوشير", "eng": "Beauregard"}, "hasc": "US-LA-BE"},
                                    {"name": {"ara": "بينفيل", "eng": "Bienville"}, "hasc": "US-LA-BI"},
                                    {"name": {"ara": "بوسير", "eng": "Bossier"}, "hasc": "US-LA-BO"},
                                    {"name": {"ara": "كادو", "eng": "Caddo"}, "hasc": "US-LA-CA"},
                                    {"name": {"ara": "كالكاسيو", "eng": "Calcasieu"}, "hasc": "US-LA-CL"},
                                    {"name": {"ara": "كالدويل", "eng": "Caldwell"}, "hasc": "US-LA-CW"},
                                    {"name": {"ara": "كاميرون", "eng": "Cameron"}, "hasc": "US-LA-CM"},
                                    {"name": {"ara": "كاتاهولا", "eng": "Catahoula"}, "hasc": "US-LA-CT"},
                                    {"name": {"ara": "كليبورن", "eng": "Claiborne"}, "hasc": "US-LA-CB"},
                                    {"name": {"ara": "كونكورديا", "eng": "Concordia"}, "hasc": "US-LA-CO"},
                                    {"name": {"ara": "دي سوتو", "eng": "De Soto"}, "hasc": "US-LA-DS"},
                                    {"name": {"ara": "إيست باطن روج", "eng": "East Baton Rouge"}, "hasc": "US-LA-EB"},
                                    {"name": {"ara": "إيست كارول", "eng": "East Carroll"}, "hasc": "US-LA-EC"},
                                    {"name": {"ara": "إيست فيليسيانا", "eng": "East Feliciana"}, "hasc": "US-LA-EF"},
                                    {"name": {"ara": "إيفانجلين", "eng": "Evangeline"}, "hasc": "US-LA-EV"},
                                    {"name": {"ara": "فرانكلين", "eng": "Franklin"}, "hasc": "US-LA-FR"},
                                    {"name": {"ara": "غرانت", "eng": "Grant"}, "hasc": "US-LA-GR"},
                                    {"name": {"ara": "إيبيرفيل", "eng": "Iberia"}, "hasc": "US-LA-IB"},
                                    {"name": {"ara": "إيبرفيل", "eng": "Iberville"}, "hasc": "US-LA-IV"},
                                    {"name": {"ara": "جاكسون", "eng": "Jackson"}, "hasc": "US-LA-JA"},
                                    {"name": {"ara": "جيفرسون", "eng": "Jefferson"}, "hasc": "US-LA-JE"},
                                    {"name": {"ara": "جيفرسون ديفيس", "eng": "Jefferson Davis"}, "hasc": "US-LA-JD"},
                                    {"name": {"ara": "لافايت", "eng": "Lafayette"}, "hasc": "US-LA-LF"},
                                    {"name": {"ara": "لافورش", "eng": "Lafourche"}, "hasc": "US-LA-LA"},
                                    {"name": {"ara": "لا سال", "eng": "La Salle"}, "hasc": "US-LA-LS"},
                                    {"name": {"ara": "لينكولن", "eng": "Lincoln"}, "hasc": "US-LA-LN"},
                                    {"name": {"ara": "ليفينغستون", "eng": "Livingston"}, "hasc": "US-LA-LV"},
                                    {"name": {"ara": "ماديسون", "eng": "Madison"}, "hasc": "US-LA-MA"},
                                    {"name": {"ara": "مورهاوس", "eng": "Morehouse"}, "hasc": "US-LA-MO"},
                                    {"name": {"ara": "ناتشيتوتشيس", "eng": "Natchitoches"}, "hasc": "US-LA-NA"},
                                    {"name": {"ara": "أورلينز", "eng": "Orleans"}, "hasc": "US-LA-OR"},
                                    {"name": {"ara": "أواتشيتا", "eng": "Ouachita"}, "hasc": "US-LA-OU"},
                                    {"name": {"ara": "بلاكيمين", "eng": "Plaquemines"}, "hasc": "US-LA-PL"},
                                    {"name": {"ara": "بوينت كوبي", "eng": "Pointe Coupee"}, "hasc": "US-LA-PC"},
                                    {"name": {"ara": "رابيدز", "eng": "Rapides"}, "hasc": "US-LA-RA"},
                                    {"name": {"ara": "ريد ريفير", "eng": "Red River"}, "hasc": "US-LA-RR"},
                                    {"name": {"ara": "ريتشلاند", "eng": "Richland"}, "hasc": "US-LA-RI"},
                                    {"name": {"ara": "سابين", "eng": "Sabine"}, "hasc": "US-LA-SA"},
                                    {"name": {"ara": "سانت برنارد", "eng": "St. Bernard"}, "hasc": "US-LA-SB"},
                                    {"name": {"ara": "سانت شارلز", "eng": "St. Charles"}, "hasc": "US-LA-SC"},
                                    {"name": {"ara": "سانت هيلينا", "eng": "St. Helena"}, "hasc": "US-LA-SH"},
                                    {"name": {"ara": "سانت جيمس", "eng": "St. James"}, "hasc": "US-LA-SJ"},
                                    {
                                        "name": {"ara": "سانت جون الرسول الإنجيلي", "eng": "St. John the Baptist"},
                                        "hasc": "US-LA-ST"
                                    },
                                    {"name": {"ara": "سانت لاندري", "eng": "St. Landry"}, "hasc": "US-LA-SL"},
                                    {"name": {"ara": "سانت مارتن", "eng": "St. Martin"}, "hasc": "US-LA-SM"},
                                    {"name": {"ara": "سانت ماري", "eng": "St. Mary"}, "hasc": "US-LA-SY"},
                                    {"name": {"ara": "سانت تاماني", "eng": "St. Tammany"}, "hasc": "US-LA-SP"},
                                    {"name": {"ara": "تانجيباهوا", "eng": "Tangipahoa"}, "hasc": "US-LA-TA"},
                                    {"name": {"ara": "تينساس", "eng": "Tensas"}, "hasc": "US-LA-TE"},
                                    {"name": {"ara": "تيريبون", "eng": "Terrebonne"}, "hasc": "US-LA-TR"},
                                    {"name": {"ara": "يونيون", "eng": "Union"}, "hasc": "US-LA-UN"},
                                    {"name": {"ara": "فيرميليون", "eng": "Vermilion"}, "hasc": "US-LA-VE"},
                                    {"name": {"ara": "فيرنون", "eng": "Vernon"}, "hasc": "US-LA-VR"},
                                    {"name": {"ara": "واشينطن", "eng": "Washington"}, "hasc": "US-LA-WA"},
                                    {"name": {"ara": "ويبستر", "eng": "Webster"}, "hasc": "US-LA-WE"},
                                    {"name": {"ara": "ويست باطن روج", "eng": "West Baton Rouge"}, "hasc": "US-LA-WB"},
                                    {"name": {"ara": "ويست كارول", "eng": "West Carroll"}, "hasc": "US-LA-WC"},
                                    {"name": {"ara": "ويست فيليسيانا", "eng": "West Feliciana"}, "hasc": "US-LA-WF"},
                                    {"name": {"ara": "وين", "eng": "Winn"}, "hasc": "US-LA-WI"}
                                ]
                            }
                        ]
                    },
                    {
                        "name": {
                            "ara": "كنتاكي",
                            "eng": "Kentucky"
                        },
                        "hasc": "US-KY"
                    },
                    {
                        "name": {
                            "ara": "أوريغون",
                            "eng": "Oregon"
                        },
                        "hasc": "US-OR"
                    },
                    {
                        "name": {
                            "ara": "أوكلاهوما",
                            "eng": "Oklahoma"
                        },
                        "hasc": "US-OK"
                    },
                    {
                        "name": {
                            "ara": "كونيتيكت",
                            "eng": "Connecticut"
                        },
                        "hasc": "US-CT"
                    },
                    {
                        "name": {
                            "ara": "يوتا",
                            "eng": "Utah"
                        },
                        "hasc": "US-UT"
                    },
                    {
                        "name": {
                            "ara": "نيفادا",
                            "eng": "Nevada"
                        },
                        "hasc": "US-NV"
                    },
                    {
                        "name": {
                            "ara": "مسيسيبي",
                            "eng": "Mississippi"
                        },
                        "hasc": "US-MS"
                    },
                    {
                        "name": {
                            "ara": "أركنساس",
                            "eng": "Arkansas"
                        },
                        "hasc": "US-AR"
                    },
                    {
                        "name": {
                            "ara": "كانساس",
                            "eng": "Kansas"
                        },
                        "hasc": "US-KS"
                    },
                    {
                        "name": {
                            "ara": "نيومكسيكو",
                            "eng": "New Mexico"
                        },
                        "hasc": "US-NM"
                    },
                    {
                        "name": {
                            "ara": "نيبراسكا",
                            "eng": "Nebraska"
                        },
                        "hasc": "US-NE"
                    },
                    {
                        "name": {
                            "ara": "ويست فيرجينيا",
                            "eng": "West Virginia"
                        },
                        "hasc": "US-WV"
                    },
                    {
                        "name": {
                            "ara": "أيداهو",
                            "eng": "Idaho"
                        },
                        "hasc": "US-ID"
                    },
                    {
                        "name": {
                            "ara": "هاواي",
                            "eng": "Hawaii"
                        },
                        "hasc": "US-HI"
                    },
                    {
                        "name": {
                            "ara": "نيو هامبشير",
                            "eng": "New Hampshire"
                        },
                        "hasc": "US-NH"
                    },
                    {
                        "name": {
                            "ara": "مين",
                            "eng": "Maine"
                        },
                        "hasc": "US-ME"
                    },
                    {
                        "name": {
                            "ara": "مونتانا",
                            "eng": "Montana"
                        },
                        "hasc": "US-MT"
                    },
                    {
                        "name": {
                            "ara": "رواد آيلاند",
                            "eng": "Rhode Island"
                        },
                        "hasc": "US-RI"
                    },
                    {
                        "name": {
                            "ara": "ديلاوير",
                            "eng": "Delaware"
                        },
                        "hasc": "US-DE"
                    },
                    {
                        "name": {
                            "ara": "ساوث داكوتا",
                            "eng": "South Dakota"
                        },
                        "hasc": "US-SD"
                    },
                    {
                        "name": {
                            "ara": "نورث داكوتا",
                            "eng": "North Dakota"
                        },
                        "hasc": "US-ND"
                    },
                    {
                        "name": {
                            "ara": "ألاسكا",
                            "eng": "Alaska"
                        },
                        "hasc": "US-AK"
                    },
                    {
                        "name": {
                            "ara": "فيرمونت",
                            "eng": "Vermont"
                        },
                        "hasc": "US-VT"
                    },
                    {
                        "name": {
                            "ara": "وايومنغ",
                            "eng": "Wyoming"
                        },
                        "hasc": "US-WY"
                    }
                ]
            }
        ]
    },
    {
        "name": {
            "ara": "جزر الولايات المتحدة البعيدة الصغيرة",
            "eng": "United States Minor Outlying Islands"
        },
        "alpha2Code": "UM",
        "alpha3Code": "UMI",
        "numberCode": "581",
        "phonePrefix": "+1",
        "primaryCurrencies": ["USD"],
        "mainLanguage": "eng",  // ISO 639-3 code for English, for official purposes
        "otherLanguages": [],  // No other languages as there is generally no population
        "subAdministrative": [
            {
                "childDivisionTypeKey": "island",
                "name": {
                    "ara": "تقسيمة الجزر",
                    "eng": "islands division"
                },
                "fromDate": null,
                "throughDate": null,
                "areas": [
                    {"name": {"ara": "بيكر", "eng": "Baker Island"}},
                    {"name": {"ara": "هوولاند", "eng": "Howland Island"}},
                    {"name": {"ara": "جارفيس", "eng": "Jarvis Island"}},
                    {"name": {"ara": "جونستون", "eng": "Johnston Atoll"}},
                    {"name": {"ara": "كينغمان ريف", "eng": "Kingman Reef"}},
                    {"name": {"ara": "ميدواي", "eng": "Midway Atoll"}},
                    {"name": {"ara": "نافاسا", "eng": "Navassa Island"}},
                    {"name": {"ara": "واك", "eng": "Wake Island"}}
                ]
            }
        ]
    },
    {
        "name": {
            "ara": "أوغندا",
            "eng": "Uganda"
        },
        "alpha2Code": "UG",
        "alpha3Code": "UGA",
        "numberCode": "800",
        "phonePrefix": "+256",
        "primaryCurrencies": ["UGX"],
        "mainLanguage": "swa", // ISO 639-3 code for Swahili
        "otherLanguages": ["eng", "lug"], // ISO 639-3 codes for English and Luganda
        "subAdministrative": [
            {
                "childDivisionTypeKey": "region",
                "name": {
                    "ara": "المناطق",
                    "eng": "Regions"
                },
                "fromDate": null,
                "throughDate": null,
                "areas": [
                    {
                        "name": {"ara": "مركز", "eng": "Central"},
                        "hasc": "UG.CE",
                        "subAdministrative": [
                            {
                                "childDivisionTypeKey": "district",
                                "name": {
                                    "ara": "مديريات المركز",
                                    "eng": "Districts of Central"
                                },
                                "fromDate": null,
                                "throughDate": null,
                                "areas": [
                                    {"name": {"ara": "كامبالا", "eng": "Kampala"}},
                                    {"name": {"ara": "موكونو", "eng": "Mukono"}},
                                    {"name": {"ara": "بويكو", "eng": "Buikwe"}},
                                    {"name": {"ara": "كالانغالا", "eng": "Kalangala"}},
                                    {"name": {"ara": "كايونغا", "eng": "Kayunga"}},
                                    {"name": {"ara": "مبوغو", "eng": "Mubende"}},
                                    {"name": {"ara": "لويرو", "eng": "Luwero"}},
                                    {"name": {"ara": "ميتيانا", "eng": "Mityana"}},
                                    {"name": {"ara": "مبارارا", "eng": "Mbarara"}},
                                    {"name": {"ara": "ناكاسيكي", "eng": "Nakaseke"}},
                                    {"name": {"ara": "ناكاسونغولا", "eng": "Nakasongola"}},
                                    {"name": {"ara": "راكاي", "eng": "Rakai"}},
                                    {"name": {"ara": "سيمبابولي", "eng": "Sembabule"}},
                                    {"name": {"ara": "واكيسو", "eng": "Wakiso"}}
                                ]
                            }
                        ]
                    },
                    {
                        "name": {"ara": "شرق", "eng": "Eastern"},
                        "hasc": "UG.EA",
                        "subAdministrative": [
                            {
                                "childDivisionTypeKey": "district",
                                "name": {
                                    "ara": "مديريات الشرق",
                                    "eng": "Districts of Eastern"
                                },
                                "fromDate": null,
                                "throughDate": null,
                                "areas": [
                                    {"name": {"ara": "مبال", "eng": "Mbale"}},
                                    {"name": {"ara": "جينجا", "eng": "Jinja"}},
                                    {"name": {"ara": "بوسيا", "eng": "Busia"}},
                                    {"name": {"ara": "إيغانغا", "eng": "Iganga"}},
                                    {"name": {"ara": "كابتشوروا", "eng": "Kapchorwa"}},
                                    {"name": {"ara": "كامولي", "eng": "Kamuli"}},
                                    {"name": {"ara": "كومي", "eng": "Kumi"}},
                                    {"name": {"ara": "سوروتي", "eng": "Soroti"}},
                                    {"name": {"ara": "تورورو", "eng": "Tororo"}},
                                    {"name": {"ara": "ناموتومبا", "eng": "Namutumba"}},
                                    {"name": {"ara": "باليسا", "eng": "Pallisa"}},
                                    {"name": {"ara": "بوداكا", "eng": "Budaka"}},
                                    {"name": {"ara": "بوكوا", "eng": "Bukwa"}},
                                    {"name": {"ara": "مانافوا", "eng": "Manafwa"}}
                                ]
                            }
                        ]
                    },
                    {
                        "name": {"ara": "شمال", "eng": "Northern"},
                        "hasc": "UG.NO",
                        "subAdministrative": [
                            {
                                "childDivisionTypeKey": "district",
                                "name": {
                                    "ara": "مديريات الشمال",
                                    "eng": "Districts of Northern"
                                },
                                "fromDate": null,
                                "throughDate": null,
                                "areas": [
                                    {"name": {"ara": "غولو", "eng": "Gulu"}, "hasc": "UG.GU"},
                                    {"name": {"ara": "ليرا", "eng": "Lira"}, "hasc": "UG.LI"},
                                    {"name": {"ara": "أروا", "eng": "Arua"}, "hasc": "UG.AR"},
                                    {"name": {"ara": "ادجوماني", "eng": "Adjumani"}, "hasc": "UG.AJ"},
                                    {"name": {"ara": "أمورو", "eng": "Amuru"}, "hasc": "UG.AM"},
                                    {"name": {"ara": "أبيم", "eng": "Abim"}, "hasc": "UG.AB"},
                                    {"name": {"ara": "كوتيدو", "eng": "Kotido"}, "hasc": "UG.KO"},
                                    {"name": {"ara": "كيتغوم", "eng": "Kitgum"}, "hasc": "UG.KI"},
                                    {"name": {"ara": "لامو", "eng": "Lamwo"}, "hasc": "UG.LA"},
                                    {"name": {"ara": "نبيم", "eng": "Napak"}, "hasc": "UG.NA"},
                                    {"name": {"ara": "مويو", "eng": "Moyo"}, "hasc": "UG.MO"},
                                    {"name": {"ara": "نيويا", "eng": "Nwoya"}, "hasc": "UG.NW"},
                                    {"name": {"ara": "أوبونغي", "eng": "Obongi"}, "hasc": "UG.OB"},
                                    {"name": {"ara": "أويام", "eng": "Oyam"}, "hasc": "UG.OY"},
                                    {"name": {"ara": "بادي", "eng": "Pader"}, "hasc": "UG.PA"},
                                    {"name": {"ara": "يومبي", "eng": "Yumbe"}, "hasc": "UG.YU"},
                                    {"name": {"ara": "زومبي", "eng": "Zombo"}, "hasc": "UG.ZO"}
                                ]
                            }
                        ]
                    },
                    {
                        "name": {"ara": "غرب", "eng": "Western"},
                        "hasc": "UG.WE",
                        "subAdministrative": [
                            {
                                "childDivisionTypeKey": "district",
                                "name": {
                                    "ara": "مديريات الغرب",
                                    "eng": "Districts of Western"
                                },
                                "fromDate": null,
                                "throughDate": null,
                                "areas": [
                                    {"name": {"ara": "مبارارا", "eng": "Mbarara"}},
                                    {"name": {"ara": "كاسيس", "eng": "Kasese"}},
                                    {"name": {"ara": "بونديبوجو", "eng": "Bundibugyo"}},
                                    {"name": {"ara": "بوشيني", "eng": "Bushenyi"}},
                                    {"name": {"ara": "كابال", "eng": "Kabale"}},
                                    {"name": {"ara": "كابارول", "eng": "Kabarole"}},
                                    {"name": {"ara": "كاموينج", "eng": "Kamwenge"}},
                                    {"name": {"ara": "كانونجو", "eng": "Kanungu"}},
                                    {"name": {"ara": "كيرهورو", "eng": "Kiryandongo"}},
                                    {"name": {"ara": "كيسورو", "eng": "Kisoro"}},
                                    {"name": {"ara": "ماسيندي", "eng": "Masindi"}},
                                    {"name": {"ara": "نتونغامو", "eng": "Ntungamo"}},
                                    {"name": {"ara": "ربارارا", "eng": "Rubirizi"}},
                                    {"name": {"ara": "شيما", "eng": "Sheema"}},
                                    {"name": {"ara": "تورورو", "eng": "Tororo"}}
                                ]
                            }
                        ]
                    }
                ]
            }
        ]
    },
    {
        "name": {
            "ara": "أوكرانيا",
            "eng": "Ukraine"
        },
        "alpha2Code": "UA",
        "alpha3Code": "UKR",
        "numberCode": "804",
        "phonePrefix": "+380",
        "primaryCurrencies": ["UAH"],
        "mainLanguage": "ukr",  // ISO 639-3 code for Ukrainian
        "otherLanguages": ["rus", "tat", "rom"],  // ISO 639-3 codes for Russian, Tatar, and Romani
        "subAdministrative": [
            {
                "childDivisionTypeKey": "oblast",
                "name": {
                    "ara": "مقاطعات اوكرانيا",
                    "eng": "Oblasts of Ukraine"
                },
                "fromDate": "1932-02-27",  // The first oblasts were formed in 1932
                "throughDate": null,
                "areas": [
                    {"name": {"ara": "كييف", "eng": "Kiev"}, "hasc": "UA.KV"},
                    {"name": {"ara": "خاركيف", "eng": "Kharkiv"}, "hasc": "UA.KH"},
                    {"name": {"ara": "أوديسا", "eng": "Odessa"}, "hasc": "UA.OD"},
                    {"name": {"ara": "دنيبرو", "eng": "Dnipro"}, "hasc": "UA.DP"},
                    {"name": {"ara": "دونيتسك", "eng": "Donetsk"}, "hasc": "UA.DO"},
                    {"name": {"ara": "زابوروجيا", "eng": "Zaporizhia"}, "hasc": "UA.ZP"},
                    {"name": {"ara": "لفيف", "eng": "Lviv"}, "hasc": "UA.LV"},
                    {"name": {"ara": "كريميا", "eng": "Crimea"}, "hasc": "UA.KR"},
                    {"name": {"ara": "ميكولايف", "eng": "Mykolaiv"}, "hasc": "UA.MK"},
                    {"name": {"ara": "لوغانسك", "eng": "Luhansk"}, "hasc": "UA.LU"},
                    {"name": {"ara": "بولتافا", "eng": "Poltava"}, "hasc": "UA.PL"},
                    {"name": {"ara": "تشيرنيهيف", "eng": "Chernihiv"}, "hasc": "UA.CH"},
                    {"name": {"ara": "سومي", "eng": "Sumy"}, "hasc": "UA.SM"},
                    {"name": {"ara": "تشيركاسي", "eng": "Cherkasy"}, "hasc": "UA.CK"},
                    {"name": {"ara": "تيرنوبيل", "eng": "Ternopil"}, "hasc": "UA.TP"},
                    {"name": {"ara": "فينيتسا", "eng": "Vinnytsia"}, "hasc": "UA.VI"},
                    {"name": {"ara": "زاكارباتيا", "eng": "Zakarpattia"}, "hasc": "UA.ZK"},
                    {"name": {"ara": "تشيرنيفتسي", "eng": "Chernivtsi"}, "hasc": "UA.CV"},
                    {"name": {"ara": "إيفانو-فرانكيفسك", "eng": "Ivano-Frankivsk"}, "hasc": "UA.IF"},
                    {"name": {"ara": "ريفني", "eng": "Rivne"}, "hasc": "UA.RV"},
                    {"name": {"ara": "خميلنيتسكي", "eng": "Khmelnytskyi"}, "hasc": "UA.KM"},
                    {"name": {"ara": "كيروفوغراد", "eng": "Kirovohrad"}, "hasc": "UA.KI"},
                    {"name": {"ara": "فولين", "eng": "Volyn"}, "hasc": "UA.VO"},
                    {"name": {"ara": "خيرسون", "eng": "Kherson"}, "hasc": "UA.KS"}
                ]
            }
        ]
    },
    {
        "name": {
            "ara": "تنزانيا",
            "eng": "Tanzania, United Republic of"
        },
        "alpha2Code": "TZ",
        "alpha3Code": "TZA",
        "numberCode": "834",
        "phonePrefix": "+255",
        "primaryCurrencies": ["TZS"],
        "mainLanguage": "",  //fill this // todo
        "otherLanguages": [],  //fill this
        "subAdministrative": [ // fill this with main division of country
            {
                "childDivisionTypeKey": "", //fill this
                "name": {  //fill this with name of division, For example, the division of independence in 1990
                    "ara": "",
                    "eng": ""
                },
                "fromDate": null,  //fill this with date of division, For example, (1990-01-01)
                "throughDate": null,
                "areas": [] // names and hasc if there are
            }
        ]
    },
    {
        "name": {
            "ara": "تايوان",
            "eng": "Taiwan (Province of China)"
        },
        "alpha2Code": "TW",
        "alpha3Code": "TWN",
        "numberCode": "158",
        "phonePrefix": "+886",
        "primaryCurrencies": ["TWD"]
    },
    {
        "name": {
            "ara": "توفالو",
            "eng": "Tuvalu"
        },
        "alpha2Code": "TV",
        "alpha3Code": "TUV",
        "numberCode": "798",
        "phonePrefix": "+688",
        "primaryCurrencies": ["AUD"]
    },
    {
        "name": {
            "ara": "ترينيداد وتوباغو",
            "eng": "Trinidad and Tobago"
        },
        "alpha2Code": "TT",
        "alpha3Code": "TTO",
        "numberCode": "780",
        "phonePrefix": "+1 868",
        "primaryCurrencies": ["TTD"]
    },
    {
        "name": {
            "ara": "تركيا",
            "eng": "Turkey"
        },
        "alpha2Code": "TR",
        "alpha3Code": "TUR",
        "numberCode": "792",
        "phonePrefix": "+90",
        "primaryCurrencies": ["TRY"]
    },
    {
        "name": {
            "ara": "تونغا",
            "eng": "Tonga"
        },
        "alpha2Code": "TO",
        "alpha3Code": "TON",
        "numberCode": "776",
        "phonePrefix": "+676",
        "primaryCurrencies": ["TOP"]
    },
    {
        "name": {
            "ara": "تونس",
            "eng": "Tunisia"
        },
        "alpha2Code": "TN",
        "alpha3Code": "TUN",
        "numberCode": "788",
        "phonePrefix": "+216",
        "primaryCurrencies": ["TND"]
    },
    {
        "name": {
            "ara": "تركمانستان",
            "eng": "Turkmenistan"
        },
        "alpha2Code": "TM",
        "alpha3Code": "TKM",
        "numberCode": "795",
        "phonePrefix": "+993",
        "primaryCurrencies": ["TMT"]
    },
    {
        "name": {
            "ara": "تيمور الشرقية",
            "eng": "Timor-Leste"
        },
        "alpha2Code": "TL",
        "alpha3Code": "TLS",
        "numberCode": "626",
        "phonePrefix": "+670",
        "primaryCurrencies": ["USD"]
    },
    {
        "name": {
            "ara": "توكيلاو",
            "eng": "Tokelau"
        },
        "alpha2Code": "TK",
        "alpha3Code": "TKL",
        "numberCode": "772",
        "phonePrefix": "+690",
        "primaryCurrencies": ["NZD"]
    },
    {
        "name": {
            "ara": "طاجيكستان",
            "eng": "Tajikistan"
        },
        "alpha2Code": "TJ",
        "alpha3Code": "TJK",
        "numberCode": "762",
        "phonePrefix": "+992",
        "primaryCurrencies": ["TJS"]
    },
    {
        "name": {
            "ara": "تايلاند",
            "eng": "Thailand"
        },
        "alpha2Code": "TH",
        "alpha3Code": "THA",
        "numberCode": "764",
        "phonePrefix": "+66",
        "primaryCurrencies": ["THB"]
    },
    {
        "name": {
            "ara": "توغو",
            "eng": "Togo"
        },
        "alpha2Code": "TG",
        "alpha3Code": "TGO",
        "numberCode": "768",
        "phonePrefix": "+228",
        "primaryCurrencies": ["XOF"]
    },
    {
        "name": {
            "ara": "سلوفينيا",
            "eng": "Slovenia"
        },
        "alpha2Code": "SI",
        "alpha3Code": "SVN",
        "numberCode": "705",
        "phonePrefix": "+386",
        "primaryCurrencies": ["EUR"]
    },
    {
        "name": {
            "ara": "سانت هيلينا وأسينشين وتريستان دا كونا",
            "eng": "Saint Helena, Ascension and Tristan da Cunha"
        },
        "alpha2Code": "SH",
        "alpha3Code": "SHN",
        "numberCode": "654",
        "phonePrefix": "+290",
        "primaryCurrencies": ["SHP"]
    },
    {
        "name": {
            "ara": "سنغافورة",
            "eng": "Singapore"
        },
        "alpha2Code": "SG",
        "alpha3Code": "SGP",
        "numberCode": "702",
        "phonePrefix": "+65",
        "primaryCurrencies": ["SGD"]
    },
    {
        "name": {
            "ara": "السويد",
            "eng": "Sweden"
        },
        "alpha2Code": "SE",
        "alpha3Code": "SWE",
        "numberCode": "752",
        "phonePrefix": "+46",
        "primaryCurrencies": ["SEK"]
    },
    {
        "name": {
            "ara": "السودان",
            "eng": "Sudan"
        },
        "alpha2Code": "SD",
        "alpha3Code": "SDN",
        "numberCode": "729",
        "phonePrefix": "+249",
        "primaryCurrencies": ["SDG"]
    },
    {
        "name": {
            "ara": "سيشل",
            "eng": "Seychelles"
        },
        "alpha2Code": "SC",
        "alpha3Code": "SYC",
        "numberCode": "690",
        "phonePrefix": "+248",
        "primaryCurrencies": ["SCR"]
    },
    {
        "name": {
            "ara": "جزر سليمان",
            "eng": "Solomon Islands"
        },
        "alpha2Code": "SB",
        "alpha3Code": "SLB",
        "numberCode": "090",
        "phonePrefix": "+677",
        "primaryCurrencies": ["SBD"]
    },
    {
        "name": {
            "ara": "المملكة العربية السعودية",
            "eng": "Saudi Arabia"
        },
        "alternativeName": {
            "ara": [],
            "eng": ["KSA"]
        },
        "alpha2Code": "SA",
        "alpha3Code": "SAU",
        "numberCode": "682",
        "phonePrefix": "+966",
        "primaryCurrencies": ["SAR"],
        "mainLanguage": "ara",  // ISO 639-3 code for Arabic
        "otherLanguages": ["eng"],  // ISO 639-3 code for English
        "subAdministrative": [
            {
                "childDivisionTypeKey": "region",
                "name": {
                    "ara": "تقسيمة المناطق 1992",
                    "eng": "Regions 1992"
                },
                "fromDate": "1992-01-01",
                "throughDate": null,
                "areas": [
                    {
                        "name": {"ara": "الرياض", "eng": "Riyadh"}, "hasc": "SA.RI", "subAdministrative": [
                            {
                                "childDivisionTypeKey": "governorate",
                                "name": {
                                    "ara": "تقسيمة المناطق 1992",
                                    "eng": "Regions 1992"
                                },
                                "fromDate": "1992-01-01",
                                "throughDate": null,
                                "areas": [
                                    {"name": {"ara": "مكة المكرمة", "eng": "Mecca"}, "hasc": null},
                                ]
                            }
                        ]
                    },
                    {"name": {"ara": "مكة المكرمة", "eng": "Mecca"}, "hasc": "SA.MK"},
                    {"name": {"ara": "المدينة المنورة", "eng": "Madinah"}, "hasc": "SA.MD"},
                    {"name": {"ara": "القصيم", "eng": "Qassim"}, "hasc": "SA.QS"},
                    {"name": {"ara": "الشرقية", "eng": "Eastern Province"}, "hasc": "SA.EP"},
                    {"name": {"ara": "عسير", "eng": "Asir"}, "hasc": "SA.AS"},
                    {"name": {"ara": "تبوك", "eng": "Tabuk"}, "hasc": "SA.TB"},
                    {"name": {"ara": "حائل", "eng": "Hail"}, "hasc": "SA.HL"},
                    {"name": {"ara": "الحدود الشمالية", "eng": "Northern Borders"}, "hasc": "SA.NB"},
                    {"name": {"ara": "جازان", "eng": "Jizan"}, "hasc": "SA.JZ"},
                    {"name": {"ara": "نجران", "eng": "Najran"}, "hasc": "SA.NJ"},
                    {"name": {"ara": "الباحة", "eng": "Al-Baha"}, "hasc": "SA.BH"},
                    {"name": {"ara": "الجوف", "eng": "Al-Jawf"}, "hasc": "SA.JW"}
                ]
            }
        ]
    },
    {
        "name": {
            "ara": "سلطنة عُمان",
            "eng": "Sultanate of Oman"
        },
        "alpha2Code": "OM",
        "alpha3Code": "OMN",
        "numberCode": "512",
        "phonePrefix": "+968",
        "primaryCurrencies": ["OMR"],
        "mainLanguage": "ara",  // ISO 639-3 code for Arabic
        "otherLanguages": ["eng"],  // ISO 639-3 code for English
        "subAdministrative": [
            {
                "childDivisionTypeKey": "governorate",
                "name": {
                    "ara": "محافظات",
                    "eng": "Governorates"
                },
                "fromDate": "2011-10-28",  // Date of the most recent administrative division change
                "throughDate": null,
                "areas": [
                    {"name": {"ara": "مسقط", "eng": "Muscat"}, "hasc": "OM.MU"},
                    {"name": {"ara": "ظفار", "eng": "Dhofar"}, "hasc": "OM.ZU"},
                    {"name": {"ara": "الباطنة", "eng": "Al Batinah"}, "hasc": "OM.BA"},
                    {"name": {"ara": "الداخيلية", "eng": "Ad Dakhiliyah"}, "hasc": "OM.DA"},
                    {"name": {"ara": "الشرقية", "eng": "Ash Sharqiyah"}, "hasc": "OM.SH"},
                    {"name": {"ara": "الظاهرة", "eng": "Ad Dhahirah"}, "hasc": "OM.DH"},
                    {"name": {"ara": "مسندم", "eng": "Musandam"}, "hasc": "OM.MA"},
                    {"name": {"ara": "الوسطى", "eng": "Al Wusta"}, "hasc": "OM.WU"},
                    {"name": {"ara": "جنوب الباطنة", "eng": "South Al Batinah"}, "hasc": "OM.BS"},
                    {"name": {"ara": "جنوب الشرقية", "eng": "South Ash Sharqiyah"}, "hasc": "OM.SS"},
                    {"name": {"ara": "شمال الباطنة", "eng": "North Al Batinah"}, "hasc": "OM.BN"},
                    {"name": {"ara": "شمال الشرقية", "eng": "North Ash Sharqiyah"}, "hasc": "OM.SN"}
                ]
            }
        ]
    },
    {
        "name": {
            "ara": "رواندا",
            "eng": "Rwanda"
        },
        "alpha2Code": "RW",
        "alpha3Code": "RWA",
        "numberCode": "646",
        "phonePrefix": "+250",
        "primaryCurrencies": ["RWF"]
    },
    {
        "name": {
            "ara": "الاتحاد الروسي",
            "eng": "Russian Federation"
        },
        "alpha2Code": "RU",
        "alpha3Code": "RUS",
        "numberCode": "643",
        "phonePrefix": "+7",
        "primaryCurrencies": ["RUB"]
    },
    {
        "name": {
            "ara": "صربيا",
            "eng": "Serbia"
        },
        "alpha2Code": "RS",
        "alpha3Code": "SRB",
        "numberCode": "688",
        "phonePrefix": "+381",
        "primaryCurrencies": ["RSD"]
    },
    {
        "name": {
            "ara": "رومانيا",
            "eng": "Romania"
        },
        "alpha2Code": "RO",
        "alpha3Code": "ROU",
        "numberCode": "642",
        "phonePrefix": "+40",
        "primaryCurrencies": ["RON"]
    },
    {
        "name": {
            "ara": "ريونيون",
            "eng": "Réunion"
        },
        "alpha2Code": "RE",
        "alpha3Code": "REU",
        "numberCode": "638",
        "phonePrefix": "+262",
        "primaryCurrencies": ["EUR"]
    },
    {
        "name": {
            "ara": "قطر",
            "eng": "Qatar"
        },
        "alpha2Code": "QA",
        "alpha3Code": "QAT",
        "numberCode": "634",
        "phonePrefix": "+974",
        "primaryCurrencies": ["QAR"],
        "subAdministrative": [
            {
                "childDivisionTypeKey": "municipality",
                "name": {
                    "ara": "تقسيمة ما بعد 2004",
                    "eng": "After 2004"
                },
                "fromDate": "2004-01-01",
                "throughDate": null,
                "areas": [
                    {"name": {"ara": "الدوحة", "eng": "Doha"}},
                    {"name": {"ara": "الريان", "eng": "Al Rayyan"}},
                    {"name": {"ara": "الخور والذخيرة", "eng": "Al Khor and Al Thakhira"}},
                    {"name": {"ara": "الوكرة", "eng": "Al Wakrah"}},
                    {"name": {"ara": "الشمال", "eng": "Al Shamal"}},
                    {"name": {"ara": "أم صلال", "eng": "Umm Salal"}},
                    {"name": {"ara": "الضعاين", "eng": "Al Daayen"}}
                ]
            }
        ]
    },
    {
        "name": {
            "ara": "باراغواي",
            "eng": "Paraguay"
        },
        "alpha2Code": "PY",
        "alpha3Code": "PRY",
        "numberCode": "600",
        "phonePrefix": "+595",
        "primaryCurrencies": ["PYG"]
    },
    {
        "name": {
            "ara": "بالاو",
            "eng": "Palau"
        },
        "alpha2Code": "PW",
        "alpha3Code": "PLW",
        "numberCode": "585",
        "phonePrefix": "+680",
        "primaryCurrencies": ["USD"]
    },
    {
        "name": {
            "ara": "البرتغال",
            "eng": "Portugal"
        },
        "alpha2Code": "PT",
        "alpha3Code": "PRT",
        "numberCode": "620",
        "phonePrefix": "+351",
        "primaryCurrencies": ["EUR"]
    },
    {
        "name": {
            "ara": "فلسطين",
            "eng": "Palestine"
        },
        "alpha2Code": "PS",
        "alpha3Code": "PSE",
        "numberCode": "275",
        "phonePrefix": "+970",
        "primaryCurrencies": ["ILS"],
        "subAdministrative": [
            {
                "childDivisionTypeKey": "area",
                "name": {
                    "ara": "تقسيمة عام 1988",
                    "eng": "Division of the year 1988"
                },
                "fromDate": "1988-01-01",
                "throughDate": null,
                "areas": [
                    {
                        "name": {
                            "ara": "الضفة الغربية",
                            "eng": "West Bank"
                        },
                        "hasc": "PS.WE",
                        "subAdministrative": [
                            {
                                "childDivisionTypeKey": "governorate",
                                "name": {
                                    "ara": "محافظات الضفة الغربية",
                                    "eng": "West Bank Governorates"
                                },
                                "fromDate": null,
                                "throughDate": null,
                                "areas": [
                                    {"name": {"ara": "القدس", "eng": "Jerusalem"}, "hasc": "PS-JW"},
                                    {"name": {"ara": "نابلس", "eng": "Nablus"}, "hasc": "PS-NB"},
                                    {
                                        "name": {"ara": "رام الله والبيرة", "eng": "Ramallah and Al-Bireh"},
                                        "hasc": "PS-RA"
                                    },
                                    {"name": {"ara": "طولكرم", "eng": "Tulkarm"}, "hasc": "PS-TK"},
                                    {"name": {"ara": "طوباس", "eng": "Tubas"}, "hasc": "PS-TB"},
                                    {"name": {"ara": "قلقيلية", "eng": "Qalqilya"}, "hasc": "PS-QL"},
                                    {"name": {"ara": "سلفيت", "eng": "Salfit"}, "hasc": "PS-SF"},
                                    {"name": {"ara": "جنين", "eng": "Jenin"}, "hasc": "PS-JN"},
                                    {
                                        "name": {"ara": "أريحا والأغوار", "eng": "Jericho and the Jordan Valley"},
                                        "hasc": "PS-JR",
                                        "alternativeName": {
                                            "ara": "مدينة القمر",
                                            "eng": "Al-Qamar City"
                                        }
                                    },
                                    {"name": {"ara": "الخليل", "eng": "Hebron"}, "hasc": "PS-HB"},
                                    {"name": {"ara": "بيت لحم", "eng": "Bethlehem"}, "hasc": "PS-BH"}
                                ]
                            }
                        ]
                    },
                    {
                        "name": {
                            "ara": "قطاع غزة",
                            "eng": "Gaza Strip"
                        },
                        "hasc": "PS.GZ",
                        "subAdministrative": [
                            {
                                "childDivisionTypeKey": "governorate",
                                "name": {
                                    "ara": "محافظات قطاع غزة",
                                    "eng": "Gaza Strip Governorates"
                                },
                                "fromDate": null,
                                "throughDate": null,
                                "areas": [
                                    {"name": {"ara": "غزة", "eng": "Gaza"}, "hasc": "PS-GA"},
                                    {"name": {"ara": "خان يونس", "eng": "Khan Yunis"}, "hasc": "PS-KY"},
                                    {"name": {"ara": "رفح", "eng": "Rafah"}, "hasc": "PS-RF"},
                                    {"name": {"ara": "شمال غزة", "eng": "North Gaza"}, "hasc": "PS-NG"},
                                    {
                                        "name": {"ara": "دير البلح (الوسطى)", "eng": "Deir al-Balah (Central)"},
                                        "hasc": "PS-DB"
                                    }
                                ]
                            }
                        ]
                    },
                    {
                        "name": {
                            "ara": "الداخل",
                            "eng": "Interior"
                        },
                        "hasc": "",
                        "subAdministrative": [
                            {
                                "childDivisionTypeKey": "governorate",
                                "name": {
                                    "ara": "مدن الداخل الفلسطيني",
                                    "eng": "Cities of the occupied Palestinian interior"
                                },
                                "fromDate": null,
                                "throughDate": null,
                                "areas": [
                                    {"name": {"ara": "القدس", "eng": "Jerusalem"}},
                                    {"name": {"ara": "العفولة", "eng": "Afula"}, "hasc": null},
                                    {"name": {"ara": "عكا", "eng": "Acre"}, "hasc": null},
                                    {"name": {"ara": "بيسان", "eng": "Beisan"}, "hasc": null},
                                    {"name": {"ara": "كرمئيل", "eng": "Karmiel"}, "hasc": null},
                                    {"name": {"ara": "كريات شمونة", "eng": "Kiryat Shmona"}, "hasc": null},
                                    {"name": {"ara": "ترشيحا", "eng": "Tirshiha"}, "hasc": null},
                                    {"name": {"ara": "مجدال هعيمق", "eng": "Migdal HaEmek"}, "hasc": null},
                                    {"name": {"ara": "نهاريا", "eng": "Nahariya"}, "hasc": null},
                                    {"name": {"ara": "الناصرة", "eng": "Nazareth"}, "hasc": null},
                                    {"name": {"ara": "الناصرة العليا", "eng": "Upper Nazareth"}, "hasc": null},
                                    {"name": {"ara": "صفد", "eng": "Safed"}, "hasc": null},
                                    {"name": {"ara": "طبريا", "eng": "Tiberias"}, "hasc": null},
                                    {"name": {"ara": "سخنين", "eng": "Sakhnin"}, "hasc": null},
                                    {"name": {"ara": "طمرة", "eng": "Tamra"}, "hasc": null},
                                    {"name": {"ara": "شفا عمرو", "eng": "Shefa-'Amr"}, "hasc": null},
                                    {"name": {"ara": "يوكنعام", "eng": "Yokneam"}, "hasc": null},
                                    {"name": {"ara": "الرملة", "eng": "Ramla"}, "hasc": null},
                                    {"name": {"ara": "اللد", "eng": "Lod"}, "hasc": null},
                                    {"name": {"ara": "الطيبة", "eng": "Tayibe"}, "hasc": null},
                                    {"name": {"ara": "الطيرة", "eng": "Tira"}, "hasc": null},
                                    {"name": {"ara": "قلنسوة", "eng": "Qalansawe"}, "hasc": null},
                                    {"name": {"ara": "كفر قاسم", "eng": "Kafr Qasim"}, "hasc": null},
                                    {
                                        "name": {"ara": "يفني (يبنة قبل النكبة)", "eng": "Yibna (pre-1948 Yavne)"},
                                        "hasc": null
                                    },
                                    {"name": {"ara": "بئر السبع", "eng": "Be'er Sheva"}, "hasc": null},
                                    {"name": {"ara": "إسدود", "eng": "Ashdod"}, "hasc": null},
                                    {"name": {"ara": "عسقلان", "eng": "Ashkelon"}, "hasc": null},
                                    {"name": {"ara": "رهط", "eng": "Rahat"}, "hasc": null},
                                    {"name": {"ara": "عراد", "eng": "Arad"}, "hasc": null},
                                    {"name": {"ara": "الخضيرة", "eng": "Hadera"}, "hasc": null},
                                    {"name": {"ara": "حيفا", "eng": "Haifa"}, "hasc": null},
                                    {"name": {"ara": "نيشير", "eng": "Nesher"}, "hasc": null},
                                    {"name": {"ara": "أور عقيفا", "eng": "Or Akiva"}, "hasc": null},
                                    {"name": {"ara": "كريات آتا", "eng": "Kiryat Ata"}, "hasc": null},
                                    {"name": {"ara": "كريات بياليك", "eng": "Kiryat Bialik"}, "hasc": null},
                                    {"name": {"ara": "كريات موصقين", "eng": "Kiryat Motzkin"}, "hasc": null},
                                    {"name": {"ara": "كريات يام", "eng": "Kiryat Yam"}, "hasc": null},
                                    {"name": {"ara": "أم الفحم", "eng": "Umm al-Fahm"}, "hasc": null},
                                    {"name": {"ara": "طيرة الكرمل", "eng": "Tirat Carmel"}, "hasc": null},
                                    {"name": {"ara": "باقة الغربية", "eng": "Baqa al-Gharbiyye"}, "hasc": null}
                                ]
                            }
                        ]
                    }
                ]
            }
        ]
    },
    {
        "name": {
            "ara": "بورتو ريكو",
            "eng": "Puerto Rico"
        },
        "alpha2Code": "PR",
        "alpha3Code": "PRI",
        "numberCode": "630",
        "phonePrefix": "+1",
        "primaryCurrencies": ["USD"]
    },
    {
        "name": {
            "ara": "بيتكيرن",
            "eng": "Pitcairn"
        },
        "alpha2Code": "PN",
        "alpha3Code": "PCN",
        "numberCode": "612",
        "phonePrefix": "+64",
        "primaryCurrencies": ["NZD"]
    },
    {
        "name": {
            "ara": "نيوي",
            "eng": "Niue"
        },
        "alpha2Code": "NU",
        "alpha3Code": "NIU",
        "numberCode": "570",
        "phonePrefix": "+683",
        "primaryCurrencies": ["NZD"]
    },
    {
        "name": {
            "ara": "ناورو",
            "eng": "Nauru"
        },
        "alpha2Code": "NR",
        "alpha3Code": "NRU",
        "numberCode": "520",
        "phonePrefix": "+674",
        "primaryCurrencies": ["AUD"]
    },
    {
        "name": {
            "ara": "نيبال",
            "eng": "Nepal"
        },
        "alpha2Code": "NP",
        "alpha3Code": "NPL",
        "numberCode": "524",
        "phonePrefix": "+977",
        "primaryCurrencies": ["NPR"]
    },
    {
        "name": {
            "ara": "النرويج",
            "eng": "Norway"
        },
        "alpha2Code": "NO",
        "alpha3Code": "NOR",
        "numberCode": "578",
        "phonePrefix": "+47",
        "primaryCurrencies": ["NOK"]
    },
    {
        "name": {
            "ara": "هولندا",
            "eng": "Netherlands (the)"
        },
        "alpha2Code": "NL",
        "alpha3Code": "NLD",
        "numberCode": "528",
        "phonePrefix": "+31",
        "primaryCurrencies": ["EUR"]
    },
    {
        "name": {
            "ara": "نيكاراجوا",
            "eng": "Nicaragua"
        },
        "alpha2Code": "NI",
        "alpha3Code": "NIC",
        "numberCode": "558",
        "phonePrefix": "+505",
        "primaryCurrencies": ["NIO"]
    },
    {
        "name": {
            "ara": "نيجيريا",
            "eng": "Nigeria"
        },
        "alpha2Code": "NG",
        "alpha3Code": "NGA",
        "numberCode": "566",
        "phonePrefix": "+234",
        "primaryCurrencies": ["NGN"]
    },
    {
        "name": {
            "ara": "جزيرة نورفولك",
            "eng": "Norfolk Island"
        },
        "alpha2Code": "NF",
        "alpha3Code": "NFK",
        "numberCode": "574",
        "phonePrefix": "+672",
        "primaryCurrencies": ["AUD"]
    },
    {
        "name": {
            "ara": "النيجر",
            "eng": "Niger (the)"
        },
        "alpha2Code": "NE",
        "alpha3Code": "NER",
        "numberCode": "562",
        "phonePrefix": "+227",
        "primaryCurrencies": ["XOF"]
    },
    {
        "name": {
            "ara": "كاليدونيا الجديدة",
            "eng": "New Caledonia"
        },
        "alpha2Code": "NC",
        "alpha3Code": "NCL",
        "numberCode": "540",
        "phonePrefix": "+687",
        "primaryCurrencies": ["XPF"]
    },
    {
        "name": {
            "ara": "ناميبيا",
            "eng": "Namibia"
        },
        "alpha2Code": "NA",
        "alpha3Code": "NAM",
        "numberCode": "516",
        "phonePrefix": "+264",
        "primaryCurrencies": ["NAD", "ZAR"]
    },
    {
        "name": {
            "ara": "موزمبيق",
            "eng": "Mozambique"
        },
        "alpha2Code": "MZ",
        "alpha3Code": "MOZ",
        "numberCode": "508",
        "phonePrefix": "+258",
        "primaryCurrencies": ["MZN"]
    },
    {
        "name": {
            "ara": "ماليزيا",
            "eng": "Malaysia"
        },
        "alpha2Code": "MY",
        "alpha3Code": "MYS",
        "numberCode": "458",
        "phonePrefix": "+60",
        "primaryCurrencies": ["MYR"]
    },
    {
        "name": {
            "ara": "المكسيك",
            "eng": "Mexico"
        },
        "alpha2Code": "MX",
        "alpha3Code": "MEX",
        "numberCode": "484",
        "phonePrefix": "+52",
        "primaryCurrencies": ["MXN"]
    },
    {
        "name": {
            "ara": "ملاوي",
            "eng": "Malawi"
        },
        "alpha2Code": "MW",
        "alpha3Code": "MWI",
        "numberCode": "454",
        "phonePrefix": "+265",
        "primaryCurrencies": ["MWK"]
    },
    {
        "name": {
            "ara": "جزر المالديف",
            "eng": "Maldives"
        },
        "alpha2Code": "MV",
        "alpha3Code": "MDV",
        "numberCode": "462",
        "phonePrefix": "+960",
        "primaryCurrencies": ["MVR"]
    },
    {
        "name": {
            "ara": "موريشيوس",
            "eng": "Mauritius"
        },
        "alpha2Code": "MU",
        "alpha3Code": "MUS",
        "numberCode": "480",
        "phonePrefix": "+230",
        "primaryCurrencies": ["MUR"]
    },
    {
        "name": {
            "ara": "مالطا",
            "eng": "Malta"
        },
        "alpha2Code": "MT",
        "alpha3Code": "MLT",
        "numberCode": "470",
        "phonePrefix": "+356",
        "primaryCurrencies": ["EUR"]
    },
    {
        "name": {
            "ara": "مونتسرات",
            "eng": "Montserrat"
        },
        "alpha2Code": "MS",
        "alpha3Code": "MSR",
        "numberCode": "500",
        "phonePrefix": "+1 664",
        "primaryCurrencies": ["XCD"]
    },
    {
        "name": {
            "ara": "موريتانيا",
            "eng": "Mauritania"
        },
        "alpha2Code": "MR",
        "alpha3Code": "MRT",
        "numberCode": "478",
        "phonePrefix": "+222",
        "primaryCurrencies": ["MRU"]
    },
    {
        "name": {
            "ara": "مارتينيك",
            "eng": "Martinique"
        },
        "alpha2Code": "MQ",
        "alpha3Code": "MTQ",
        "numberCode": "474",
        "phonePrefix": "+596",
        "primaryCurrencies": ["EUR"]
    },
    {
        "name": {
            "ara": "جزر ماريانا الشمالية",
            "eng": "Northern Mariana Islands (the)"
        },
        "alpha2Code": "MP",
        "alpha3Code": "MNP",
        "numberCode": "580",
        "phonePrefix": "+1 670",
        "primaryCurrencies": ["USD"]
    },
    {
        "name": {
            "ara": "ماكاو",
            "eng": "Macao"
        },
        "alpha2Code": "MO",
        "alpha3Code": "MAC",
        "numberCode": "446",
        "phonePrefix": "+853",
        "primaryCurrencies": ["MOP"]
    },
    {
        "name": {
            "ara": "منغوليا",
            "eng": "Mongolia"
        },
        "alpha2Code": "MN",
        "alpha3Code": "MNG",
        "numberCode": "496",
        "phonePrefix": "+976",
        "primaryCurrencies": ["MNT"]
    },
    {
        "name": {
            "ara": "ميانمار",
            "eng": "Myanmar"
        },
        "alpha2Code": "MM",
        "alpha3Code": "MMR",
        "numberCode": "104",
        "phonePrefix": "+95",
        "primaryCurrencies": ["MMK"]
    },
    {
        "name": {
            "ara": "مالي",
            "eng": "Mali"
        },
        "alpha2Code": "ML",
        "alpha3Code": "MLI",
        "numberCode": "466",
        "phonePrefix": "+223",
        "primaryCurrencies": ["XOF"]
    },
    {
        "name": {
            "ara": "جمهورية مقدونيا",
            "eng": "Republic of North Macedonia"
        },
        "alpha2Code": "MK",
        "alpha3Code": "MKD",
        "numberCode": "807",
        "phonePrefix": "+389",
        "primaryCurrencies": ["MKD"]
    },
    {
        "name": {
            "ara": "جزر مارشال",
            "eng": "Marshall Islands (the)"
        },
        "alpha2Code": "MH",
        "alpha3Code": "MHL",
        "numberCode": "584",
        "phonePrefix": "+692",
        "primaryCurrencies": ["USD"]
    },
    {
        "name": {
            "ara": "مدغشقر",
            "eng": "Madagascar"
        },
        "alpha2Code": "MG",
        "alpha3Code": "MDG",
        "numberCode": "450",
        "phonePrefix": "+261",
        "primaryCurrencies": ["MGA"]
    },
    {
        "name": {
            "ara": "سانت مارتن",
            "eng": "Saint Martin (French part)"
        },
        "alpha2Code": "MF",
        "alpha3Code": "MAF",
        "numberCode": "663",
        "phonePrefix": "+590",
        "primaryCurrencies": ["EUR"]
    },
    {
        "name": {
            "ara": "الجبل الأسود",
            "eng": "Montenegro"
        },
        "alpha2Code": "ME",
        "alpha3Code": "MNE",
        "numberCode": "499",
        "phonePrefix": "+382",
        "primaryCurrencies": ["EUR"]
    },
    {
        "name": {
            "ara": "مولدوفا",
            "eng": "Moldova (the Republic of)"
        },
        "alpha2Code": "MD",
        "alpha3Code": "MDA",
        "numberCode": "498",
        "phonePrefix": "+373",
        "primaryCurrencies": ["MDL"]
    },
    {
        "name": {
            "ara": "موناكو",
            "eng": "Monaco"
        },
        "alpha2Code": "MC",
        "alpha3Code": "MCO",
        "numberCode": "492",
        "phonePrefix": "+377",
        "primaryCurrencies": ["EUR"]
    },
    {
        "name": {
            "ara": "المغرب",
            "eng": "Morocco"
        },
        "alpha2Code": "MA",
        "alpha3Code": "MAR",
        "numberCode": "504",
        "phonePrefix": "+212",
        "primaryCurrencies": ["MAD"]
    },
    {
        "name": {
            "ara": "ليبيا",
            "eng": "Libya"
        },
        "alpha2Code": "LY",
        "alpha3Code": "LBY",
        "numberCode": "434",
        "phonePrefix": "+218",
        "primaryCurrencies": ["LYD"]
    },
    {
        "name": {
            "ara": "لاتفيا",
            "eng": "Latvia"
        },
        "alpha2Code": "LV",
        "alpha3Code": "LVA",
        "numberCode": "428",
        "phonePrefix": "+371",
        "primaryCurrencies": ["EUR"]
    },
    {
        "name": {
            "ara": "لوكسمبورغ",
            "eng": "Luxembourg"
        },
        "alpha2Code": "LU",
        "alpha3Code": "LUX",
        "numberCode": "442",
        "phonePrefix": "+352",
        "primaryCurrencies": ["EUR"]
    },
    {
        "name": {
            "ara": "ليتوانيا",
            "eng": "Lithuania"
        },
        "alpha2Code": "LT",
        "alpha3Code": "LTU",
        "numberCode": "440",
        "phonePrefix": "+370",
        "primaryCurrencies": ["EUR"]
    },
    {
        "name": {
            "ara": "ليسوتو",
            "eng": "Lesotho"
        },
        "alpha2Code": "LS",
        "alpha3Code": "LSO",
        "numberCode": "426",
        "phonePrefix": "+266",
        "primaryCurrencies": ["LSL", "ZAR"]
    },
    {
        "name": {
            "ara": "ليبيريا",
            "eng": "Liberia"
        },
        "alpha2Code": "LR",
        "alpha3Code": "LBR",
        "numberCode": "430",
        "phonePrefix": "+231",
        "primaryCurrencies": ["LRD"]
    },
    {
        "name": {
            "ara": "سريلانكا",
            "eng": "Sri Lanka"
        },
        "alpha2Code": "LK",
        "alpha3Code": "LKA",
        "numberCode": "144",
        "phonePrefix": "+94",
        "primaryCurrencies": ["LKR"]
    },
    {
        "name": {
            "ara": "ليختنشتاين",
            "eng": "Liechtenstein"
        },
        "alpha2Code": "LI",
        "alpha3Code": "LIE",
        "numberCode": "438",
        "phonePrefix": "+423",
        "primaryCurrencies": ["CHF"]
    },
    {
        "name": {
            "ara": "سانت لوسيا",
            "eng": "Saint Lucia"
        },
        "alpha2Code": "LC",
        "alpha3Code": "LCA",
        "numberCode": "662",
        "phonePrefix": "+1 758",
        "primaryCurrencies": ["XCD"]
    },
    {
        "name": {
            "ara": "لبنان",
            "eng": "Lebanon"
        },
        "alpha2Code": "LB",
        "alpha3Code": "LBN",
        "numberCode": "422",
        "phonePrefix": "+961",
        "primaryCurrencies": ["LBP"],
        "subAdministrative": [
            {
                "childDivisionTypeKey": "governorate",
                "name": {
                    "ara": "المحافظات",
                    "eng": "Governorates"
                },
                "fromDate": "2017-08-01",
                "throughDate": null,
                "areas": [
                    {"name": {"ara": "بيروت", "eng": "Beirut"}, "hasc": null},
                    {"name": {"ara": "جبل لبنان", "eng": "Mount Lebanon"}, "hasc": null},
                    {"name": {"ara": "لبنان الشمالي", "eng": "North Governorate"}, "hasc": null},
                    {"name": {"ara": "البقاع", "eng": "Bekaa"}, "hasc": null},
                    {"name": {"ara": "الجنوب", "eng": "South Governorate"}, "hasc": null},
                    {"name": {"ara": "النبطية", "eng": "Nabatieh"}, "hasc": null},
                    {"name": {"ara": "عكار", "eng": "Akkar"}, "hasc": null},
                    {"name": {"ara": "بعلبك الهرمل", "eng": "Baalbek-Hermel"}, "hasc": null},
                    {"name": {"ara": "كسروان جبيل", "eng": "Keserwan-Jbeil"}, "hasc": null}
                ]
            }
        ]
    },
    {
        "name": {
            "ara": "جمهورية لاو الديمقراطية الشعبية",
            "eng": "Lao People's Democratic Republic (the)"
        },
        "alpha2Code": "LA",
        "alpha3Code": "LAO",
        "numberCode": "418",
        "phonePrefix": "+856",
        "primaryCurrencies": ["LAK"]
    },
    {
        "name": {
            "ara": "كازاخستان",
            "eng": "Kazakhstan"
        },
        "alpha2Code": "KZ",
        "alpha3Code": "KAZ",
        "numberCode": "398",
        "phonePrefix": "+7",
        "primaryCurrencies": ["KZT"]
    },
    {
        "name": {
            "ara": "جزر كايمان",
            "eng": "Cayman Islands (the)"
        },
        "alpha2Code": "KY",
        "alpha3Code": "CYM",
        "numberCode": "136",
        "phonePrefix": "+1 345",
        "primaryCurrencies": ["KYD"]
    },
    {
        "name": {
            "ara": "الكويت",
            "eng": "Kuwait"
        },
        "alpha2Code": "KW",
        "alpha3Code": "KWT",
        "numberCode": "414",
        "phonePrefix": "+965",
        "primaryCurrencies": ["KWD"]
    },
    {
        "name": {
            "ara": "جمهورية كوريا",
            "eng": "Korea (the Republic of)"
        },
        "alpha2Code": "KR",
        "alpha3Code": "KOR",
        "numberCode": "410",
        "phonePrefix": "+82",
        "primaryCurrencies": ["KRW"]
    },
    {
        "name": {
            "ara": "جمهورية كوريا الديمقراطية الشعبية",
            "eng": "Korea (the Democratic People's Republic of)"
        },
        "alpha2Code": "KP",
        "alpha3Code": "PRK",
        "numberCode": "408",
        "phonePrefix": "+850",
        "primaryCurrencies": ["KPW"]
    },
    {
        "name": {
            "ara": "سانت كيتس ونيفيس",
            "eng": "Saint Kitts and Nevis"
        },
        "alpha2Code": "KN",
        "alpha3Code": "KNA",
        "numberCode": "659",
        "phonePrefix": "+1 869",
        "primaryCurrencies": ["XCD"]
    },
    {
        "name": {
            "ara": "جزر القمر",
            "eng": "Comoros (the)"
        },
        "alpha2Code": "KM",
        "alpha3Code": "COM",
        "numberCode": "174",
        "phonePrefix": "+269",
        "primaryCurrencies": ["KMF"]
    },
    {
        "name": {
            "ara": "كيريباتي",
            "eng": "Kiribati"
        },
        "alpha2Code": "KI",
        "alpha3Code": "KIR",
        "numberCode": "296",
        "phonePrefix": "+686",
        "primaryCurrencies": ["AUD"]
    },
    {
        "name": {
            "ara": "كمبوديا",
            "eng": "Cambodia"
        },
        "alpha2Code": "KH",
        "alpha3Code": "KHM",
        "numberCode": "116",
        "phonePrefix": "+855",
        "primaryCurrencies": ["KHR"]
    },
    {
        "name": {
            "ara": "قيرغيزستان",
            "eng": "Kyrgyzstan"
        },
        "alpha2Code": "KG",
        "alpha3Code": "KGZ",
        "numberCode": "417",
        "phonePrefix": "+996",
        "primaryCurrencies": ["KGS"]
    },
    {
        "name": {
            "ara": "كينيا",
            "eng": "Kenya"
        },
        "alpha2Code": "KE",
        "alpha3Code": "KEN",
        "numberCode": "404",
        "phonePrefix": "+254",
        "primaryCurrencies": ["KES"]
    },
    {
        "name": {
            "ara": "اليابان",
            "eng": "Japan"
        },
        "alpha2Code": "JP",
        "alpha3Code": "JPN",
        "numberCode": "392",
        "phonePrefix": "+81",
        "primaryCurrencies": ["JPY"]
    },
    {
        "name": {
            "ara": "الأردن",
            "eng": "Jordan"
        },
        "alternativeName": {
            "ara": ["المملكة الأردنية الهاشمية"],
            "eng": ["The Hashemite Kingdom of Jordan"]
        },
        "alpha2Code": "JO",
        "alpha3Code": "JOR",
        "numberCode": "400",
        "phonePrefix": "+962",
        "primaryCurrencies": ["JOD"],
        "subAdministrative": [
            {
                "childDivisionTypeKey": "governorate",
                "name": {
                    "ara": "تقسيمة عام 2000",
                    "eng": "Division of the year 2000"
                },
                "fromDate": "2000-01-01",
                "throughDate": null,
                "areas": [
                    {"name": {"ara": "عمان", "eng": "Amman"}},
                    {"name": {"ara": "الزرقاء", "eng": "Zarqa"}},
                    {"name": {"ara": "إربد", "eng": "Irbid"}},
                    {"name": {"ara": "المفرق", "eng": "Mafraq"}},
                    {"name": {"ara": "جرش", "eng": "Jerash"}},
                    {"name": {"ara": "عجلون", "eng": "Ajloun"}},
                    {"name": {"ara": "البلقاء", "eng": "Balqa"}},
                    {"name": {"ara": "مأدبا", "eng": "Madaba"}},
                    {"name": {"ara": "الكرك", "eng": "Karak"}},
                    {"name": {"ara": "الطفيلة", "eng": "Tafilah"}},
                    {"name": {"ara": "معان", "eng": "Ma'an"}},
                    {"name": {"ara": "عقبة", "eng": "Aqaba"}}
                ]
            }
        ]
    },
    {
        "name": {
            "ara": "جامايكا",
            "eng": "Jamaica"
        },
        "alpha2Code": "JM",
        "alpha3Code": "JAM",
        "numberCode": "388",
        "phonePrefix": "+1 876",
        "primaryCurrencies": ["JMD"]
    },
    {
        "name": {
            "ara": "سورية",
            "eng": "Syria"
        },
        "alpha2Code": "SY",
        "alpha3Code": "SYR",
        "numberCode": "760",
        "phonePrefix": "+963",
        "primaryCurrencies": ["SYP"],
        "subAdministrative": [
            {
                "childDivisionTypeKey": "governorate",
                "name": {
                    "ara": "المحافظات",
                    "eng": "Governorates"
                },
                "fromDate": null,
                "throughDate": null,
                "areas": [
                    {
                        "name": {"ara": "دمشق", "eng": "Damascus"},
                        "hasc": null,
                        "subAdministrative": []
                    },
                    {
                        "name": {"ara": "حلب", "eng": "Aleppo"},
                        "hasc": null,
                        "subAdministrative": []
                    },
                    {
                        "name": {"ara": "حمص", "eng": "Homs"},
                        "hasc": null,
                        "subAdministrative": []
                    },
                    {
                        "name": {"ara": "حماة", "eng": "Hama"},
                        "hasc": null,
                        "subAdministrative": []
                    },
                    {
                        "name": {"ara": "اللاذقية", "eng": "Latakia"},
                        "hasc": null,
                        "subAdministrative": []
                    },
                    {
                        "name": {"ara": "دير الزور", "eng": "Deir ez-Zor"},
                        "hasc": null,
                        "subAdministrative": []
                    },
                    {
                        "name": {"ara": "السويداء", "eng": "As-Suwayda"},
                        "hasc": null,
                        "subAdministrative": []
                    },
                    {
                        "name": {"ara": "الحسكة", "eng": "Al-Hasakah"},
                        "hasc": null,
                        "subAdministrative": []
                    },
                    {
                        "name": {"ara": "القنيطرة", "eng": "Quneitra"},
                        "hasc": null,
                        "subAdministrative": []
                    },
                    {
                        "name": {"ara": "طرطوس", "eng": "Tartus"},
                        "hasc": null,
                        "subAdministrative": []
                    },
                    {
                        "name": {"ara": "إدلب", "eng": "Idlib"},
                        "hasc": null,
                        "subAdministrative": []
                    },
                    {
                        "name": {"ara": "الرقة", "eng": "Raqqa"},
                        "hasc": null,
                        "subAdministrative": []
                    },
                    {
                        "name": {"ara": "ريف دمشق", "eng": "Rif Dimashq"},
                        "hasc": null,
                        "subAdministrative": []
                    },
                    {
                        "name": {"ara": "درعا", "eng": "Daraa"},
                        "hasc": null,
                        "subAdministrative": []
                    }
                ]
            }
        ]
    },
    {
        "name": {
            "ara": "جيرسي",
            "eng": "Jersey"
        },
        "alpha2Code": "JE",
        "alpha3Code": "JEY",
        "numberCode": "832",
        "phonePrefix": "+44",
        "primaryCurrencies": ["GBP"]
    },
    {
        "name": {
            "ara": "إيطاليا",
            "eng": "Italy"
        },
        "alpha2Code": "IT",
        "alpha3Code": "ITA",
        "numberCode": "380",
        "phonePrefix": "+39",
        "primaryCurrencies": ["EUR"]
    },
    {
        "name": {
            "ara": "آيسلندا",
            "eng": "Iceland"
        },
        "alpha2Code": "IS",
        "alpha3Code": "ISL",
        "numberCode": "352",
        "phonePrefix": "+354",
        "primaryCurrencies": ["ISK"]
    },
    {
        "name": {
            "ara": "جمهورية إيران الإسلامية",
            "eng": "Iran (Islamic Republic of)"
        },
        "alpha2Code": "IR",
        "alpha3Code": "IRN",
        "numberCode": "364",
        "phonePrefix": "+98",
        "primaryCurrencies": ["IRR"]
    },
    {
        "name": {
            "ara": "العراق",
            "eng": "Iraq"
        },
        "alpha2Code": "IQ",
        "alpha3Code": "IRQ",
        "numberCode": "368",
        "phonePrefix": "+964",
        "primaryCurrencies": ["IQD"],
        "mainLanguage": "ara",  // ISO 639-3 code for Arabic
        "otherLanguages": ["kur", "syr"],  // ISO 639-3 codes for Kurdish and Syriac
        "subAdministrative": [
            {
                "childDivisionTypeKey": "governorate",
                "name": {
                    "ara": "محافظات",
                    "eng": "Governorates"
                },
                "fromDate": "2003-05-01",  // Date of the most recent administrative division change
                "throughDate": null,
                "areas": [
                    {"name": {"ara": "بغداد", "eng": "Baghdad"}, "hasc": "IQ.BG"},
                    {"name": {"ara": "البصرة", "eng": "Basra"}, "hasc": "IQ.BA"},
                    {"name": {"ara": "الأنبار", "eng": "Al-Anbar"}, "hasc": "IQ.AN"},
                    {"name": {"ara": "نينوى", "eng": "Nineveh"}, "hasc": "IQ.NI"},
                    {"name": {"ara": "كركوك", "eng": "Kirkuk"}, "hasc": "IQ.TS"},
                    {"name": {"ara": "السليمانية", "eng": "Sulaymaniyah"}, "hasc": "IQ.SU"},
                    {"name": {"ara": "أربيل", "eng": "Erbil"}, "hasc": "IQ.AR"},
                    {"name": {"ara": "الديوانية", "eng": "Al-Diwaniyah"}, "hasc": "IQ.QA"},
                    {"name": {"ara": "النجف", "eng": "Najaf"}, "hasc": "IQ.NA"},
                    {"name": {"ara": "كربلاء", "eng": "Karbala"}, "hasc": "IQ.KA"},
                    {"name": {"ara": "المثنى", "eng": "Al Muthanna"}, "hasc": "IQ.MU"},
                    {"name": {"ara": "القادسية", "eng": "Al-Qadisiyyah"}, "hasc": "IQ.QA"},
                    {"name": {"ara": "بابل", "eng": "Babil"}, "hasc": "IQ.BB"},
                    {"name": {"ara": "واسط", "eng": "Wasit"}, "hasc": "IQ.WA"},
                    {"name": {"ara": "صلاح الدين", "eng": "Saladin"}, "hasc": "IQ.SD"},
                    {"name": {"ara": "ذي قار", "eng": "Dhi Qar"}, "hasc": "IQ.DQ"},
                    {"name": {"ara": "ميسان", "eng": "Maysan"}, "hasc": "IQ.MA"},
                    {"name": {"ara": "دهوك", "eng": "Dohuk"}, "hasc": "IQ.DH"},
                    {"name": {"ara": "حلبجة", "eng": "Halabja"}, "hasc": "IQ.HA"}
                ]
            }
        ]
    },
    {
        "name": {
            "ara": "إقليم المحيط الهندي البريطاني",
            "eng": "British Indian Ocean Territory (the)"
        },
        "alpha2Code": "IO",
        "alpha3Code": "IOT",
        "numberCode": "086",
        "phonePrefix": "+246",
        "primaryCurrencies": ["USD"]
    },
    {
        "name": {
            "ara": "الهند",
            "eng": "India"
        },
        "alpha2Code": "IN",
        "alpha3Code": "IND",
        "numberCode": "356",
        "phonePrefix": "+91",
        "primaryCurrencies": ["INR"]
    },
    {
        "name": {
            "ara": "جزيرة مان",
            "eng": "Isle of Man"
        },
        "alpha2Code": "IM",
        "alpha3Code": "IMN",
        "numberCode": "833",
        "phonePrefix": "+44",
        "primaryCurrencies": ["GBP"]
    },
    {
        "name": {
            "ara": "اسرائيل",
            "eng": "Israel"
        },
        "alternativeName": {
            "ara": ["اسرائيل"],
            "eng": ["Israel"]
        },
        "blackList": [],
        "alpha2Code": "IL",
        "alpha3Code": "ISR",
        "numberCode": "376",
        "phonePrefix": "+972",
        "primaryCurrencies": ["ILS"],
        "subAdministrative": [
            {
                "childDivisionTypeKey": "district",
                "name": {
                    "ara": "تقسيمة الأقاليم",
                    "eng": "District Division"
                },
                "fromDate": null,
                "throughDate": null,
                "areas": [
                    {
                        "name": {
                            "ara": "تل أبيب",
                            "eng": "Tel Aviv"
                        },
                        "subAdministrative": []
                    },
                    {
                        "name": {
                            "ara": "القدس",
                            "eng": "Jerusalem"
                        },
                        "subAdministrative": []
                    },
                    {
                        "name": {
                            "ara": "الشمال",
                            "eng": "Northern"
                        },
                        "subAdministrative": [
                            {
                                "childDivisionTypeKey": "city",
                                "name": {
                                    "ara": "مدن الشمال",
                                    "eng": "cities of the north"
                                },
                                "fromDate": null,
                                "throughDate": null,
                                "areas": [
                                    {"name": {"ara": "العفولة", "eng": "Afula"}, "hasc": null},
                                    {"name": {"ara": "عكا", "eng": "Acre"}, "hasc": null},
                                    {"name": {"ara": "بيسان", "eng": "Beisan"}, "hasc": null},
                                    {"name": {"ara": "كرمئيل", "eng": "Karmiel"}, "hasc": null},
                                    {"name": {"ara": "كريات شمونة", "eng": "Kiryat Shmona"}, "hasc": null},
                                    {"name": {"ara": "ترشيحا", "eng": "Tirshiha"}, "hasc": null},
                                    {"name": {"ara": "مجدال هعيمق", "eng": "Migdal HaEmek"}, "hasc": null},
                                    {"name": {"ara": "نهاريا", "eng": "Nahariya"}, "hasc": null},
                                    {"name": {"ara": "الناصرة", "eng": "Nazareth"}, "hasc": null},
                                    {"name": {"ara": "الناصرة العليا", "eng": "Upper Nazareth"}, "hasc": null},
                                    {"name": {"ara": "صفد", "eng": "Safed"}, "hasc": null},
                                    {"name": {"ara": "طبريا", "eng": "Tiberias"}, "hasc": null},
                                    {"name": {"ara": "سخنين", "eng": "Sakhnin"}, "hasc": null},
                                    {"name": {"ara": "طمرة", "eng": "Tamra"}, "hasc": null},
                                    {"name": {"ara": "شفا عمرو", "eng": "Shefa-'Amr"}, "hasc": null},
                                    {"name": {"ara": "يوكنعام", "eng": "Yokneam"}, "hasc": null},
                                ]
                            }
                        ]
                    },
                    {
                        "name": {
                            "ara": "المركز (لواء الوسطى)",
                            "eng": "Central"
                        },
                        "subAdministrative": [
                            {
                                "childDivisionTypeKey": "city",
                                "name": {
                                    "ara": "مدن لواء الوسطى",
                                    "eng": "cities of the center"
                                },
                                "fromDate": null,
                                "throughDate": null,
                                "areas": [
                                    {"name": {"ara": "الرملة", "eng": "Ramla"}, "hasc": null},
                                    {"name": {"ara": "اللد", "eng": "Lod"}, "hasc": null},
                                    {"name": {"ara": "الطيبة", "eng": "Tayibe"}, "hasc": null},
                                    {"name": {"ara": "الطيرة", "eng": "Tira"}, "hasc": null},
                                    {"name": {"ara": "قلنسوة", "eng": "Qalansawe"}, "hasc": null},
                                    {"name": {"ara": "كفر قاسم", "eng": "Kafr Qasim"}, "hasc": null},
                                    {
                                        "name": {"ara": "يفني (يبنة قبل النكبة)", "eng": "Yibna (pre-1948 Yavne)"},
                                        "hasc": null
                                    },
                                ]
                            }
                        ]
                    },
                    {
                        "name": {
                            "ara": "الجنوب",
                            "eng": "Southern"
                        },
                        "subAdministrative": [
                            {
                                "childDivisionTypeKey": "city",
                                "name": {
                                    "ara": "مدن لواء الجنوب",
                                    "eng": "cities of the south"
                                },
                                "fromDate": null,
                                "throughDate": null,
                                "areas": [
                                    {"name": {"ara": "بئر السبع", "eng": "Be'er Sheva"}, "hasc": null},
                                    {"name": {"ara": "إسدود", "eng": "Ashdod"}, "hasc": null},
                                    {"name": {"ara": "عسقلان", "eng": "Ashkelon"}, "hasc": null},
                                    {"name": {"ara": "رهط", "eng": "Rahat"}, "hasc": null},
                                    {"name": {"ara": "عراد", "eng": "Arad"}, "hasc": null},
                                ]
                            }
                        ]
                    },
                    {
                        "name": {
                            "ara": "حيفا",
                            "eng": "Haifa"
                        },
                        "subAdministrative": [
                            {
                                "childDivisionTypeKey": "city",
                                "name": {
                                    "ara": "مدن لواء حيفا",
                                    "eng": "cities of Haifa"
                                },
                                "fromDate": null,
                                "throughDate": null,
                                "areas": [
                                    {"name": {"ara": "الخضيرة", "eng": "Hadera"}, "hasc": null},
                                    {"name": {"ara": "حيفا", "eng": "Haifa"}, "hasc": null},
                                    {"name": {"ara": "نيشير", "eng": "Nesher"}, "hasc": null},
                                    {"name": {"ara": "أور عقيفا", "eng": "Or Akiva"}, "hasc": null},
                                    {"name": {"ara": "كريات آتا", "eng": "Kiryat Ata"}, "hasc": null},
                                    {"name": {"ara": "كريات بياليك", "eng": "Kiryat Bialik"}, "hasc": null},
                                    {"name": {"ara": "كريات موصقين", "eng": "Kiryat Motzkin"}, "hasc": null},
                                    {"name": {"ara": "كريات يام", "eng": "Kiryat Yam"}, "hasc": null},
                                    {"name": {"ara": "أم الفحم", "eng": "Umm al-Fahm"}, "hasc": null},
                                    {"name": {"ara": "طيرة الكرمل", "eng": "Tirat Carmel"}, "hasc": null},
                                    {"name": {"ara": "باقة الغربية", "eng": "Baqa al-Gharbiyye"}, "hasc": null}
                                ]
                            }
                        ]
                    }
                ]
            }
        ]
    },
    {
        "name": {
            "ara": "إيرلندا",
            "eng": "Ireland"
        },
        "alpha2Code": "IE",
        "alpha3Code": "IRL",
        "numberCode": "372",
        "phonePrefix": "+353",
        "primaryCurrencies": ["EUR"]
    },
    {
        "name": {
            "ara": "إندونيسيا",
            "eng": "Indonesia"
        },
        "alpha2Code": "ID",
        "alpha3Code": "IDN",
        "numberCode": "360",
        "phonePrefix": "+62",
        "primaryCurrencies": ["IDR"]
    },
    {
        "name": {
            "ara": "المجر",
            "eng": "Hungary"
        },
        "alpha2Code": "HU",
        "alpha3Code": "HUN",
        "numberCode": "348",
        "phonePrefix": "+36",
        "primaryCurrencies": ["HUF"]
    },
    {
        "name": {
            "ara": "هايتي",
            "eng": "Haiti"
        },
        "alpha2Code": "HT",
        "alpha3Code": "HTI",
        "numberCode": "332",
        "phonePrefix": "+509",
        "primaryCurrencies": ["HTG"]
    },
    {
        "name": {
            "ara": "كرواتيا",
            "eng": "Croatia"
        },
        "alpha2Code": "HR",
        "alpha3Code": "HRV",
        "numberCode": "191",
        "phonePrefix": "+385",
        "primaryCurrencies": ["HRK"]
    },
    {
        "name": {
            "ara": "هندوراس",
            "eng": "Honduras"
        },
        "alpha2Code": "HN",
        "alpha3Code": "HND",
        "numberCode": "340",
        "phonePrefix": "+504",
        "primaryCurrencies": ["HNL"]
    },
    {
        "name": {
            "ara": "جزيرة هيرد وجزر ماكدونالد",
            "eng": "Heard Island and McDonald Islands"
        },
        "alpha2Code": "HM",
        "alpha3Code": "HMD",
        "numberCode": "334",
        "phonePrefix": "+672",
        "primaryCurrencies": ["AUD"]
    },
    {
        "name": {
            "ara": "هونغ كونغ",
            "eng": "Hong Kong"
        },
        "alpha2Code": "HK",
        "alpha3Code": "HKG",
        "numberCode": "344",
        "phonePrefix": "+852",
        "primaryCurrencies": ["HKD"]
    },
    {
        "name": {
            "ara": "غيانا",
            "eng": "Guyana"
        },
        "alpha2Code": "GY",
        "alpha3Code": "GUY",
        "numberCode": "328",
        "phonePrefix": "+592",
        "primaryCurrencies": ["GYD"]
    },
    {
        "name": {
            "ara": "غينيا بيساو",
            "eng": "Guinea-Bissau"
        },
        "alpha2Code": "GW",
        "alpha3Code": "GNB",
        "numberCode": "624",
        "phonePrefix": "+245",
        "primaryCurrencies": ["XOF"]
    },
    {
        "name": {
            "ara": "غوام",
            "eng": "Guam"
        },
        "alpha2Code": "GU",
        "alpha3Code": "GUM",
        "numberCode": "316",
        "phonePrefix": "+1 671",
        "primaryCurrencies": ["USD"]
    },
    {
        "name": {
            "ara": "غواتيمالا",
            "eng": "Guatemala"
        },
        "alpha2Code": "GT",
        "alpha3Code": "GTM",
        "numberCode": "320",
        "phonePrefix": "+502",
        "primaryCurrencies": ["GTQ"]
    },
    {
        "name": {
            "ara": "جورجيا الجنوبية وجزر ساندويتش الجنوبية",
            "eng": "South Georgia and the South Sandwich Islands"
        },
        "alpha2Code": "GS",
        "alpha3Code": "SGS",
        "numberCode": "239",
        "phonePrefix": "+500",
        "primaryCurrencies": ["GBP"]
    },
    {
        "name": {
            "ara": "اليونان",
            "eng": "Greece"
        },
        "alpha2Code": "GR",
        "alpha3Code": "GRC",
        "numberCode": "300",
        "phonePrefix": "+30",
        "primaryCurrencies": ["EUR"]
    },
    {
        "name": {
            "ara": "غينيا الاستوائية",
            "eng": "Equatorial Guinea"
        },
        "alpha2Code": "GQ",
        "alpha3Code": "GNQ",
        "numberCode": "226",
        "phonePrefix": "+240",
        "primaryCurrencies": ["XAF"]
    },
    {
        "name": {
            "ara": "غوادلوب",
            "eng": "Guadeloupe"
        },
        "alpha2Code": "GP",
        "alpha3Code": "GLP",
        "numberCode": "312",
        "phonePrefix": "+590",
        "primaryCurrencies": ["EUR"]
    },
    {
        "name": {
            "ara": "غينيا",
            "eng": "Guinea"
        },
        "alpha2Code": "GN",
        "alpha3Code": "GIN",
        "numberCode": "324",
        "phonePrefix": "+224",
        "primaryCurrencies": ["GNF"]
    },
    {
        "name": {
            "ara": "غامبيا",
            "eng": "Gambia (the)"
        },
        "alpha2Code": "GM",
        "alpha3Code": "GMB",
        "numberCode": "270",
        "phonePrefix": "+220",
        "primaryCurrencies": ["GMD"]
    },
    {
        "name": {
            "ara": "جرينلاند",
            "eng": "Greenland"
        },
        "alpha2Code": "GL",
        "alpha3Code": "GRL",
        "numberCode": "304",
        "phonePrefix": "+299",
        "primaryCurrencies": ["DKK"]
    },
    {
        "name": {
            "ara": "جبل طارق",
            "eng": "Gibraltar"
        },
        "alpha2Code": "GI",
        "alpha3Code": "GIB",
        "numberCode": "292",
        "phonePrefix": "+350",
        "primaryCurrencies": ["GIP"]
    },
    {
        "name": {
            "ara": "غانا",
            "eng": "Ghana"
        },
        "alpha2Code": "GH",
        "alpha3Code": "GHA",
        "numberCode": "288",
        "phonePrefix": "+233",
        "primaryCurrencies": ["GHS"]
    },
    {
        "name": {
            "ara": "غيرنزي",
            "eng": "Guernsey"
        },
        "alpha2Code": "GG",
        "alpha3Code": "GGY",
        "numberCode": "831",
        "phonePrefix": "+44",
        "primaryCurrencies": ["GBP"]
    },
    {
        "name": {
            "ara": "غويانا الفرنسية",
            "eng": "French Guiana"
        },
        "alpha2Code": "GF",
        "alpha3Code": "GUF",
        "numberCode": "254",
        "phonePrefix": "+594",
        "primaryCurrencies": ["EUR"]
    },
    {
        "name": {
            "ara": "جورجيا",
            "eng": "Georgia"
        },
        "alpha2Code": "GE",
        "alpha3Code": "GEO",
        "numberCode": "268",
        "phonePrefix": "+995",
        "primaryCurrencies": ["GEL"]
    },
    {
        "name": {
            "ara": "غرينادا",
            "eng": "Grenada"
        },
        "alpha2Code": "GD",
        "alpha3Code": "GRD",
        "numberCode": "308",
        "phonePrefix": "+1 473",
        "primaryCurrencies": ["XCD"]
    },
    {
        "name": {
            "ara": "المملكة المتحدة",
            "eng": "United Kingdom of Great Britain and Northern Ireland (the)"
        },
        "alpha2Code": "GB",
        "alpha3Code": "GBR",
        "numberCode": "826",
        "phonePrefix": "+44",
        "primaryCurrencies": ["GBP"]
    },
    {
        "name": {
            "ara": "الغابون",
            "eng": "Gabon"
        },
        "alpha2Code": "GA",
        "alpha3Code": "GAB",
        "numberCode": "266",
        "phonePrefix": "+241",
        "primaryCurrencies": ["XAF"]
    },
    {
        "name": {
            "ara": "فرنسا",
            "eng": "France"
        },
        "alpha2Code": "FR",
        "alpha3Code": "FRA",
        "numberCode": "250",
        "phonePrefix": "+33",
        "primaryCurrencies": ["EUR"]
    },
    {
        "name": {
            "ara": "جزر فارو",
            "eng": "Faroe Islands (the)"
        },
        "alpha2Code": "FO",
        "alpha3Code": "FRO",
        "numberCode": "234",
        "phonePrefix": "+298",
        "primaryCurrencies": ["DKK"]
    },
    {
        "name": {
            "ara": "ميكرونيزيا",
            "eng": "Micronesia (Federated States of)"
        },
        "alpha2Code": "FM",
        "alpha3Code": "FSM",
        "numberCode": "583",
        "phonePrefix": "+691",
        "primaryCurrencies": ["USD"]
    },
    {
        "name": {
            "ara": "جزر فوكلاند",
            "eng": "Falkland Islands (the) [Malvinas]"
        },
        "alpha2Code": "FK",
        "alpha3Code": "FLK",
        "numberCode": "238",
        "phonePrefix": "+500",
        "primaryCurrencies": ["FKP"]
    },
    {
        "name": {
            "ara": "فيجي",
            "eng": "Fiji"
        },
        "alpha2Code": "FJ",
        "alpha3Code": "FJI",
        "numberCode": "242",
        "phonePrefix": "+679",
        "primaryCurrencies": ["FJD"]
    },
    {
        "name": {
            "ara": "فنلندا",
            "eng": "Finland"
        },
        "alpha2Code": "FI",
        "alpha3Code": "FIN",
        "numberCode": "246",
        "phonePrefix": "+358",
        "primaryCurrencies": ["EUR"]
    },
    {
        "name": {
            "ara": "إثيوبيا",
            "eng": "Ethiopia"
        },
        "alpha2Code": "ET",
        "alpha3Code": "ETH",
        "numberCode": "231",
        "phonePrefix": "+251",
        "primaryCurrencies": ["ETB"]
    },
    {
        "name": {
            "ara": "إسبانيا",
            "eng": "Spain"
        },
        "alpha2Code": "ES",
        "alpha3Code": "ESP",
        "numberCode": "724",
        "phonePrefix": "+34",
        "primaryCurrencies": ["EUR"]
    },
    {
        "name": {
            "ara": "إريتريا",
            "eng": "Eritrea"
        },
        "alpha2Code": "ER",
        "alpha3Code": "ERI",
        "numberCode": "232",
        "phonePrefix": "+291",
        "primaryCurrencies": ["ERN"]
    },
    {
        "name": {
            "ara": "الصحراء الغربية",
            "eng": "Western Sahara"
        },
        "alpha2Code": "EH",
        "alpha3Code": "ESH",
        "numberCode": "732",
        "phonePrefix": "+212",
        "primaryCurrencies": ["MAD", "DZD"]
    },
    {
        "name": {
            "ara": "مصر",
            "eng": "Egypt"
        },
        "alpha2Code": "EG",
        "alpha3Code": "EGY",
        "numberCode": "818",
        "phonePrefix": "+20",
        "primaryCurrencies": ["EGP"],
        "subAdministrative": [
            {
                "childDivisionTypeKey": "governorate",
                "name": {
                    "ara": "المحافظات",
                    "eng": "Governorates"
                },
                "fromDate": null,
                "throughDate": null,
                "areas": [
                    {
                        "name": {"ara": "القاهرة", "eng": "Cairo"},
                        "hasc": null,
                        "subAdministrative": []
                    },
                    {
                        "name": {"ara": "الجيزة", "eng": "Giza"},
                        "hasc": null,
                        "subAdministrative": []
                    },
                    {
                        "name": {"ara": "الإسكندرية", "eng": "Alexandria"},
                        "hasc": null,
                        "subAdministrative": []
                    },
                    {
                        "name": {"ara": "الشرقية", "eng": "Sharqia"},
                        "hasc": null,
                        "subAdministrative": []
                    },
                    {
                        "name": {"ara": "الدقهلية", "eng": "Dakahlia"},
                        "hasc": null,
                        "subAdministrative": []
                    },
                    {
                        "name": {"ara": "البحر الأحمر", "eng": "Red Sea"},
                        "hasc": null,
                        "subAdministrative": []
                    },
                    {
                        "name": {"ara": "الغربية", "eng": "Gharbia"},
                        "hasc": null,
                        "subAdministrative": []
                    },
                    {
                        "name": {"ara": "أسيوط", "eng": "Asyut"},
                        "hasc": null,
                        "subAdministrative": []
                    },
                    {
                        "name": {"ara": "البحيرة", "eng": "Beheira"},
                        "hasc": null,
                        "subAdministrative": []
                    },
                    {
                        "name": {"ara": "القليوبية", "eng": "Qalyubia"},
                        "hasc": null,
                        "subAdministrative": []
                    },
                    {
                        "name": {"ara": "المنوفية", "eng": "Monufia"},
                        "hasc": null,
                        "subAdministrative": []
                    },
                    {
                        "name": {"ara": "المنيا", "eng": "Minya"},
                        "hasc": null,
                        "subAdministrative": []
                    },
                    {
                        "name": {"ara": "الفيوم", "eng": "Faiyum"},
                        "hasc": null,
                        "subAdministrative": []
                    },
                    {
                        "name": {"ara": "قنا", "eng": "Qena"},
                        "hasc": null,
                        "subAdministrative": []
                    },
                    {
                        "name": {"ara": "بني سويف", "eng": "Beni Suef"},
                        "hasc": null,
                        "subAdministrative": []
                    },
                    {
                        "name": {"ara": "سوهاج", "eng": "Sohag"},
                        "hasc": null,
                        "subAdministrative": []
                    },
                    {
                        "name": {"ara": "أسوان", "eng": "Aswan"},
                        "hasc": null,
                        "subAdministrative": []
                    },
                    {
                        "name": {"ara": "كفر الشيخ", "eng": "Kafr El Sheikh"},
                        "hasc": null,
                        "subAdministrative": []
                    },
                    {
                        "name": {"ara": "الأقصر", "eng": "Luxor"},
                        "hasc": null,
                        "subAdministrative": []
                    },
                    {
                        "name": {"ara": "مطروح", "eng": "Matrouh"},
                        "hasc": null,
                        "subAdministrative": []
                    },
                    {
                        "name": {"ara": "شمال سيناء", "eng": "North Sinai"},
                        "hasc": null,
                        "subAdministrative": []
                    },
                    {
                        "name": {"ara": "جنوب سيناء", "eng": "South Sinai"},
                        "hasc": null,
                        "subAdministrative": []
                    },
                    {
                        "name": {"ara": "بورسعيد", "eng": "Port Said"},
                        "hasc": null,
                        "subAdministrative": []
                    },
                    {
                        "name": {"ara": "دمياط", "eng": "Damietta"},
                        "hasc": null,
                        "subAdministrative": []
                    },
                    {
                        "name": {"ara": "الإسماعيلية", "eng": "Ismailia"},
                        "hasc": null,
                        "subAdministrative": []
                    },
                    {
                        "name": {"ara": "السويس", "eng": "Suez"},
                        "hasc": null,
                        "subAdministrative": []
                    }
                ]
            }
        ]
    },
    {
        "name": {
            "ara": "إستونيا",
            "eng": "Estonia"
        },
        "alpha2Code": "EE",
        "alpha3Code": "EST",
        "numberCode": "233",
        "phonePrefix": "+372",
        "primaryCurrencies": ["EUR"]
    },
    {
        "name": {
            "ara": "إكوادور",
            "eng": "Ecuador"
        },
        "alpha2Code": "EC",
        "alpha3Code": "ECU",
        "numberCode": "218",
        "phonePrefix": "+593",
        "primaryCurrencies": ["USD"]
    },
    {
        "name": {
            "ara": "الجزائر",
            "eng": "Algeria"
        },
        "alpha2Code": "DZ",
        "alpha3Code": "DZA",
        "numberCode": "012",
        "phonePrefix": "+213",
        "primaryCurrencies": ["DZD"]
    },
    {
        "name": {
            "ara": "جمهورية الدومينيكان",
            "eng": "Dominican Republic (the)"
        },
        "alpha2Code": "DO",
        "alpha3Code": "DOM",
        "numberCode": "214",
        "phonePrefix": "+1",
        "primaryCurrencies": ["DOP"]
    },
    {
        "name": {
            "ara": "دومينيكا",
            "eng": "Dominica"
        },
        "alpha2Code": "DM",
        "alpha3Code": "DMA",
        "numberCode": "212",
        "phonePrefix": "+1 767",
        "primaryCurrencies": ["XCD"]
    },
    {
        "name": {
            "ara": "الدنمارك",
            "eng": "Denmark"
        },
        "alpha2Code": "DK",
        "alpha3Code": "DNK",
        "numberCode": "208",
        "phonePrefix": "+45",
        "primaryCurrencies": ["DKK"]
    },
    {
        "name": {
            "ara": "جيبوتي",
            "eng": "Djibouti"
        },
        "alpha2Code": "DJ",
        "alpha3Code": "DJI",
        "numberCode": "262",
        "phonePrefix": "+253",
        "primaryCurrencies": ["DJF"]
    },
    {
        "name": {
            "ara": "ألمانيا",
            "eng": "Germany"
        },
        "alpha2Code": "DE",
        "alpha3Code": "DEU",
        "numberCode": "276",
        "phonePrefix": "+49",
        "primaryCurrencies": ["EUR"]
    },
    {
        "name": {
            "ara": "تشيكيا",
            "eng": "Czechia"
        },
        "alpha2Code": "CZ",
        "alpha3Code": "CZE",
        "numberCode": "203",
        "phonePrefix": "+420",
        "primaryCurrencies": ["CZK"]
    },
    {
        "name": {
            "ara": "قبرص",
            "eng": "Cyprus"
        },
        "alpha2Code": "CY",
        "alpha3Code": "CYP",
        "numberCode": "196",
        "phonePrefix": "+357",
        "primaryCurrencies": ["EUR"]
    },
    {
        "name": {
            "ara": "جزيرة الكريسماس",
            "eng": "Christmas Island"
        },
        "alpha2Code": "CX",
        "alpha3Code": "CXR",
        "numberCode": "162",
        "phonePrefix": "+61",
        "primaryCurrencies": ["AUD"]
    },
    {
        "name": {
            "ara": "كوراساو",
            "eng": "Curaçao"
        },
        "alpha2Code": "CW",
        "alpha3Code": "CUW",
        "numberCode": "531",
        "phonePrefix": "+599",
        "primaryCurrencies": ["ANG"]
    },
    {
        "name": {
            "ara": "الرأس الأخضر",
            "eng": "Cabo Verde"
        },
        "alpha2Code": "CV",
        "alpha3Code": "CPV",
        "numberCode": "132",
        "phonePrefix": "+238",
        "primaryCurrencies": ["CVE"]
    },
    {
        "name": {
            "ara": "كوبا",
            "eng": "Cuba"
        },
        "alpha2Code": "CU",
        "alpha3Code": "CUB",
        "numberCode": "192",
        "phonePrefix": "+53",
        "primaryCurrencies": ["CUP", "CUC"]
    },
    {
        "name": {
            "ara": "كوستا ريكا",
            "eng": "Costa Rica"
        },
        "alpha2Code": "CR",
        "alpha3Code": "CRI",
        "numberCode": "188",
        "phonePrefix": "+506",
        "primaryCurrencies": ["CRC"]
    },
    {
        "name": {
            "ara": "كولومبيا",
            "eng": "Colombia"
        },
        "alpha2Code": "CO",
        "alpha3Code": "COL",
        "numberCode": "170",
        "phonePrefix": "+57",
        "primaryCurrencies": ["COP"]
    },
    {
        "name": {
            "ara": "الصين",
            "eng": "China"
        },
        "alpha2Code": "CN",
        "alpha3Code": "CHN",
        "numberCode": "156",
        "phonePrefix": "+86",
        "primaryCurrencies": ["CNY"]
    },
    {
        "name": {
            "ara": "الكاميرون",
            "eng": "Cameroon"
        },
        "alpha2Code": "CM",
        "alpha3Code": "CMR",
        "numberCode": "120",
        "phonePrefix": "+237",
        "primaryCurrencies": ["XAF"]
    },
    {
        "name": {
            "ara": "تشيلي",
            "eng": "Chile"
        },
        "alpha2Code": "CL",
        "alpha3Code": "CHL",
        "numberCode": "152",
        "phonePrefix": "+56",
        "primaryCurrencies": ["CLP"]
    },
    {
        "name": {
            "ara": "جزر كوك",
            "eng": "Cook Islands (the)"
        },
        "alpha2Code": "CK",
        "alpha3Code": "COK",
        "numberCode": "184",
        "phonePrefix": "+682",
        "primaryCurrencies": ["NZD"]
    },
    {
        "name": {
            "ara": "ساحل العاج",
            "eng": "Côte d'Ivoire"
        },
        "alpha2Code": "CI",
        "alpha3Code": "CIV",
        "numberCode": "384",
        "phonePrefix": "+225",
        "primaryCurrencies": ["XOF"]
    },
    {
        "name": {
            "ara": "سويسرا",
            "eng": "Switzerland"
        },
        "alpha2Code": "CH",
        "alpha3Code": "CHE",
        "numberCode": "756",
        "phonePrefix": "+41",
        "primaryCurrencies": ["CHF"]
    },
    {
        "name": {
            "ara": "جمهورية الكونغو",
            "eng": "Congo (the)"
        },
        "alpha2Code": "CG",
        "alpha3Code": "COG",
        "numberCode": "178",
        "phonePrefix": "+242",
        "primaryCurrencies": ["XAF"]
    },
    {
        "name": {
            "ara": "جمهورية أفريقيا الوسطى",
            "eng": "Central African Republic (the)"
        },
        "alpha2Code": "CF",
        "alpha3Code": "CAF",
        "numberCode": "140",
        "phonePrefix": "+236",
        "primaryCurrencies": ["XAF"]
    },
    {
        "name": {
            "ara": "جمهورية الكونغو الديمقراطية",
            "eng": "Congo (the Democratic Republic of the)"
        },
        "alpha2Code": "CD",
        "alpha3Code": "COD",
        "numberCode": "180",
        "phonePrefix": "+243",
        "primaryCurrencies": ["CDF"]
    },
    {
        "name": {
            "ara": "جزر كوكوس",
            "eng": "Cocos (Keeling) Islands (the)"
        },
        "alpha2Code": "CC",
        "alpha3Code": "CCK",
        "numberCode": "166",
        "phonePrefix": "+61",
        "primaryCurrencies": ["AUD"]
    },
    {
        "name": {
            "ara": "كندا",
            "eng": "Canada"
        },
        "alpha2Code": "CA",
        "alpha3Code": "CAN",
        "numberCode": "124",
        "phonePrefix": "+1",
        "primaryCurrencies": ["CAD"]
    },
    {
        "name": {
            "ara": "بليز",
            "eng": "Belize"
        },
        "alpha2Code": "BZ",
        "alpha3Code": "BLZ",
        "numberCode": "084",
        "phonePrefix": "+501",
        "primaryCurrencies": ["BZD"]
    },
    {
        "name": {
            "ara": "بيلاروسيا",
            "eng": "Belarus"
        },
        "alpha2Code": "BY",
        "alpha3Code": "BLR",
        "numberCode": "112",
        "phonePrefix": "+375",
        "primaryCurrencies": ["BYN"]
    },
    {
        "name": {
            "ara": "بوتسوانا",
            "eng": "Botswana"
        },
        "alpha2Code": "BW",
        "alpha3Code": "BWA",
        "numberCode": "072",
        "phonePrefix": "+267",
        "primaryCurrencies": ["BWP"]
    },
    {
        "name": {
            "ara": "جزيرة بوفيه",
            "eng": "Bouvet Island"
        },
        "alpha2Code": "BV",
        "alpha3Code": "BVT",
        "numberCode": "074",
        "phonePrefix": "+55",
        "primaryCurrencies": ["NOK"]
    },
    {
        "name": {
            "ara": "بوتان",
            "eng": "Bhutan"
        },
        "alpha2Code": "BT",
        "alpha3Code": "BTN",
        "numberCode": "064",
        "phonePrefix": "+975",
        "primaryCurrencies": ["BTN", "INR"]
    },
    {
        "name": {
            "ara": "الباهاما",
            "eng": "Bahamas (the)"
        },
        "alpha2Code": "BS",
        "alpha3Code": "BHS",
        "numberCode": "044",
        "phonePrefix": "+1 242",
        "primaryCurrencies": ["BSD"]
    },
    {
        "name": {
            "ara": "البرازيل",
            "eng": "Brazil"
        },
        "alpha2Code": "BR",
        "alpha3Code": "BRA",
        "numberCode": "076",
        "phonePrefix": "+55",
        "primaryCurrencies": ["BRL"]
    },
    {
        "name": {
            "ara": "بونير وسانت أوستاتيوس وسابا",
            "eng": "Bonaire, Sint Eustatius and Saba"
        },
        "alpha2Code": "BQ",
        "alpha3Code": "BES",
        "numberCode": "535",
        "phonePrefix": "+599",
        "primaryCurrencies": ["USD"]
    },
    {
        "name": {
            "ara": "بوليفيا",
            "eng": "Bolivia (Plurinational State of)"
        },
        "alpha2Code": "BO",
        "alpha3Code": "BOL",
        "numberCode": "068",
        "phonePrefix": "+591",
        "primaryCurrencies": ["BOB", "BOV"]
    },
    {
        "name": {
            "ara": "بروناي",
            "eng": "Brunei Darussalam"
        },
        "alpha2Code": "BN",
        "alpha3Code": "BRN",
        "numberCode": "096",
        "phonePrefix": "+673",
        "primaryCurrencies": ["BND"]
    },
    {
        "name": {
            "ara": "برمودا",
            "eng": "Bermuda"
        },
        "alpha2Code": "BM",
        "alpha3Code": "BMU",
        "numberCode": "060",
        "phonePrefix": "+1 441",
        "primaryCurrencies": ["BMD"]
    },
    {
        "name": {
            "ara": "سانت بارتليمي",
            "eng": "Saint Barthélemy"
        },
        "alpha2Code": "BL",
        "alpha3Code": "BLM",
        "numberCode": "652",
        "phonePrefix": "+590",
        "primaryCurrencies": ["EUR"]
    },
    {
        "name": {
            "ara": "بنين",
            "eng": "Benin"
        },
        "alpha2Code": "BJ",
        "alpha3Code": "BEN",
        "numberCode": "204",
        "phonePrefix": "+229",
        "primaryCurrencies": ["XOF"]
    },
    {
        "name": {
            "ara": "بوروندي",
            "eng": "Burundi"
        },
        "alpha2Code": "BI",
        "alpha3Code": "BDI",
        "numberCode": "108",
        "phonePrefix": "+257",
        "primaryCurrencies": ["BIF"]
    },
    {
        "name": {
            "ara": "البحرين",
            "eng": "Bahrain"
        },
        "alpha2Code": "BH",
        "alpha3Code": "BHR",
        "numberCode": "048",
        "phonePrefix": "+973",
        "primaryCurrencies": ["BHD"],
        "mainLanguage": "ara",  // ISO 639-3 code for Arabic
        "otherLanguages": ["eng"],  // ISO 639-3 code for English
        "subAdministrative": [
            {
                "childDivisionTypeKey": "governorate",
                "name": {
                    "ara": "محافظات",
                    "eng": "Governorates"
                },
                "fromDate": "2002-07-03",  // Date of the most recent administrative division change
                "throughDate": null,
                "areas": [
                    {"name": {"ara": "العاصمة", "eng": "Capital"}},
                    {"name": {"ara": "محافظة المحرق", "eng": "Muharraq"}},
                    {"name": {"ara": "الجنوبية", "eng": "Southern"}},
                    {"name": {"ara": "الشمالية", "eng": "Northern"},}
                ]
            }
        ]
    },
    {
        "name": {
            "ara": "بلغاريا",
            "eng": "Bulgaria"
        },
        "alpha2Code": "BG",
        "alpha3Code": "BGR",
        "numberCode": "100",
        "phonePrefix": "+359",
        "primaryCurrencies": ["BGN"]
    },
    {
        "name": {
            "ara": "بوركينا فاسو",
            "eng": "Burkina Faso"
        },
        "alpha2Code": "BF",
        "alpha3Code": "BFA",
        "numberCode": "854",
        "phonePrefix": "+226",
        "primaryCurrencies": ["XOF"]
    },
    {
        "name": {
            "ara": "بلجيكا",
            "eng": "Belgium"
        },
        "alpha2Code": "BE",
        "alpha3Code": "BEL",
        "numberCode": "056",
        "phonePrefix": "+32",
        "primaryCurrencies": ["EUR"]
    },
    {
        "name": {
            "ara": "بنغلاديش",
            "eng": "Bangladesh"
        },
        "alpha2Code": "BD",
        "alpha3Code": "BGD",
        "numberCode": "050",
        "phonePrefix": "+880",
        "primaryCurrencies": ["BDT"]
    },
    {
        "name": {
            "ara": "بربادوس",
            "eng": "Barbados"
        },
        "alpha2Code": "BB",
        "alpha3Code": "BRB",
        "numberCode": "052",
        "phonePrefix": "+1 246",
        "primaryCurrencies": ["BBD"]
    },
    {
        "name": {
            "ara": "البوسنة والهرسك",
            "eng": "Bosnia and Herzegovina"
        },
        "alpha2Code": "BA",
        "alpha3Code": "BIH",
        "numberCode": "070",
        "phonePrefix": "+387",
        "primaryCurrencies": ["BAM"]
    },
    {
        "name": {
            "ara": "أذربيجان",
            "eng": "Azerbaijan"
        },
        "alpha2Code": "AZ",
        "alpha3Code": "AZE",
        "numberCode": "031",
        "phonePrefix": "+994",
        "primaryCurrencies": ["AZN"]
    },
    {
        "name": {
            "ara": "جزر آلاند",
            "eng": "Åland Islands"
        },
        "alpha2Code": "AX",
        "alpha3Code": "ALA",
        "numberCode": "248",
        "phonePrefix": "+358",
        "primaryCurrencies": ["EUR"]
    },
    {
        "name": {
            "ara": "أروبا",
            "eng": "Aruba"
        },
        "alpha2Code": "AW",
        "alpha3Code": "ABW",
        "numberCode": "533",
        "phonePrefix": "+297",
        "primaryCurrencies": ["AWG"]
    },
    {
        "name": {
            "ara": "أستراليا",
            "eng": "Australia"
        },
        "alpha2Code": "AU",
        "alpha3Code": "AUS",
        "numberCode": "036",
        "phonePrefix": "+61",
        "primaryCurrencies": ["AUD"]
    },
    {
        "name": {
            "ara": "النمسا",
            "eng": "Austria"
        },
        "alpha2Code": "AT",
        "alpha3Code": "AUT",
        "numberCode": "040",
        "phonePrefix": "+43",
        "primaryCurrencies": ["EUR"]
    },
    {
        "name": {
            "ara": "ساموا الأمريكية",
            "eng": "American Samoa"
        },
        "alpha2Code": "AS",
        "alpha3Code": "ASM",
        "numberCode": "016",
        "phonePrefix": "+1 684",
        "primaryCurrencies": ["USD"]
    },
    {
        "name": {
            "ara": "الأرجنتين",
            "eng": "Argentina"
        },
        "alpha2Code": "AR",
        "alpha3Code": "ARG",
        "numberCode": "032",
        "phonePrefix": "+54",
        "primaryCurrencies": ["ARS"]
    },
    {
        "name": {
            "ara": "أنتاركتيكا",
            "eng": "Antarctica"
        },
        "alpha2Code": "AQ",
        "alpha3Code": "ATA",
        "numberCode": "010",
        "phonePrefix": "+672",
        "primaryCurrencies": []
    },
    {
        "name": {
            "ara": "أنغولا",
            "eng": "Angola"
        },
        "alpha2Code": "AO",
        "alpha3Code": "AGO",
        "numberCode": "024",
        "phonePrefix": "+244",
        "primaryCurrencies": ["AOA"]
    },
    {
        "name": {
            "ara": "أرمينيا",
            "eng": "Armenia"
        },
        "alpha2Code": "AM",
        "alpha3Code": "ARM",
        "numberCode": "051",
        "phonePrefix": "+374",
        "primaryCurrencies": ["AMD"]
    },
    {
        "name": {
            "ara": "ألبانيا",
            "eng": "Albania"
        },
        "alpha2Code": "AL",
        "alpha3Code": "ALB",
        "numberCode": "008",
        "phonePrefix": "+355",
        "primaryCurrencies": ["ALL"]
    },
    {
        "name": {
            "ara": "أنغويلا",
            "eng": "Anguilla"
        },
        "alpha2Code": "AI",
        "alpha3Code": "AIA",
        "numberCode": "660",
        "phonePrefix": "+1 264",
        "primaryCurrencies": ["XCD"]
    },
    {
        "name": {
            "ara": "أنتيغوا وباربودا",
            "eng": "Antigua and Barbuda"
        },
        "alpha2Code": "AG",
        "alpha3Code": "ATG",
        "numberCode": "028",
        "phonePrefix": "+1 268",
        "primaryCurrencies": ["XCD"]
    },
    {
        "name": {
            "ara": "أفغانستان",
            "eng": "Afghanistan"
        },
        "alpha2Code": "AF",
        "alpha3Code": "AFG",
        "numberCode": "004",
        "phonePrefix": "+93",
        "primaryCurrencies": ["AFN"]
    },
    {
        "name": {
            "ara": "الإمارات العربية المتحدة",
            "eng": "United Arab Emirates (the)"
        },
        "alpha2Code": "AE",
        "alpha3Code": "ARE",
        "numberCode": "784",
        "phonePrefix": "+971",
        "primaryCurrencies": ["AED"],
        "subAdministrative": [
            {
                "childDivisionTypeKey": "emirate",
                "name": {
                    "ara": "إمارات دولة الإمارات العربية المتحدة",
                    "eng": "Emirates of the United Arab Emirates"
                },
                "fromDate": null,
                "throughDate": null,
                "areas": [
                    {"name": {"ara": "أبو ظبي", "eng": "Abu Dhabi"}},
                    {"name": {"ara": "دبي", "eng": "Dubai"}},
                    {"name": {"ara": "الشارقة", "eng": "Sharjah"}},
                    {"name": {"ara": "عجمان", "eng": "Ajman"}},
                    {"name": {"ara": "أم القيوين", "eng": "Umm Al Quwain"}},
                    {"name": {"ara": "رأس الخيمة", "eng": "Ras Al Khaimah"}},
                    {"name": {"ara": "الفجيرة", "eng": "Fujairah"}}
                ]
            }
        ]
    },
    {
        "name": {
            "ara": "أندورا",
            "eng": "Andorra"
        },
        "alpha2Code": "AD",
        "alpha3Code": "AND",
        "numberCode": "020",
        "phonePrefix": "+376",
        "primaryCurrencies": ["EUR"]
    }
];
