import {ProcessedPermission} from "@nextjs-shared/shared";

function createPermission({key, forAllRoles = false, justForAdmin = false}: ProcessedPermission): ProcessedPermission {
    if (forAllRoles && justForAdmin) {
        throw new Error('A permission cannot be set to both "forAllRoles" and "justForAdmin".');
    }
    return {key, forAllRoles, justForAdmin};
}

const Permissions = {
    /* Core */
    LOGIN_TO_SYSTEM: createPermission({key: "loginToSystem", forAllRoles: true}),

    /* System Settings */
    READ_SYSTEM_SETTINGS: createPermission({key: "readSystemSettings", justForAdmin: true}),
    UPDATE_SYSTEM_SETTINGS: createPermission({key: "updateSystemSettings", justForAdmin: true}),

    /* Users */
    CREATE_USERS: createPermission({key: "createUsers", justForAdmin: true}),
    UPDATE_USERS: createPermission({key: "updateUsers", justForAdmin: true}),
    READ_USERS: createPermission({key: "readUsers", justForAdmin: true}),
    DELETE_USERS: createPermission({key: "deleteUsers", justForAdmin: true}),

    /* Users Roles */
    CREATE_USERS_ROLES: createPermission({key: "createUsersRoles", justForAdmin: true}),
    UPDATE_USERS_ROLES: createPermission({key: "updateUsersRoles", justForAdmin: true}),
    READ_USERS_ROLES: createPermission({key: "readUsersRoles", justForAdmin: true}),
    DELETE_USERS_ROLES: createPermission({key: "deleteUsersRoles", justForAdmin: true}),

    /* Slider */
    CREATE_SLIDER: createPermission({key: "createSlider", justForAdmin: true}),
    UPDATE_SLIDER: createPermission({key: "updateSlider", justForAdmin: true}),
    READ_SLIDER: createPermission({key: "readSlider", justForAdmin: true}),
    DELETE_SLIDER: createPermission({key: "deleteSlider", justForAdmin: true}),

    /* Slider Slide */
    CREATE_SLIDER_SLIDE: createPermission({key: "createSliderSlide", justForAdmin: true}),
    UPDATE_SLIDER_SLIDE: createPermission({key: "updateSliderSlide", justForAdmin: true}),
    READ_SLIDER_SLIDE: createPermission({key: "readSliderSlide", justForAdmin: true}),
    DELETE_SLIDER_SLIDE: createPermission({key: "deleteSliderSlide", justForAdmin: true}),

    /* PostCategory */
    CREATE_POST_CATEGORY: createPermission({key: "createPostCategory", justForAdmin: true}),
    UPDATE_POST_CATEGORY: createPermission({key: "updatePostCategory", justForAdmin: true}),
    READ_POST_CATEGORY: createPermission({key: "readPostCategory", justForAdmin: true}),
    DELETE_POST_CATEGORY: createPermission({key: "deletePostCategory", justForAdmin: true}),

    /* Post */
    CREATE_POST: createPermission({key: "createPost", justForAdmin: true}),
    UPDATE_POST: createPermission({key: "updatePost", justForAdmin: true}),
    READ_POST: createPermission({key: "readPost", justForAdmin: true}),
    DELETE_POST: createPermission({key: "deletePost", justForAdmin: true}),

    /* MatchHighlight */
    CREATE_MATCH_HIGHLIGHT: createPermission({key: "createMatchHighlight", justForAdmin: true}),
    UPDATE_MATCH_HIGHLIGHT: createPermission({key: "updateMatchHighlight", justForAdmin: true}),
    READ_MATCH_HIGHLIGHT: createPermission({key: "readMatchHighlight", justForAdmin: true}),
    DELETE_MATCH_HIGHLIGHT: createPermission({key: "deleteMatchHighlight", justForAdmin: true}),

    /* Player (club players) */
    CREATE_PLAYER: createPermission({key: "createPlayer", justForAdmin: true}),
    UPDATE_PLAYER: createPermission({key: "updatePlayer", justForAdmin: true}),
    READ_PLAYER: createPermission({key: "readPlayer", justForAdmin: true}),
    DELETE_PLAYER: createPermission({key: "deletePlayer", justForAdmin: true}),

    /* Teams */
    CREATE_TEAM: createPermission({key: "createTeam", justForAdmin: true}),
    UPDATE_TEAM: createPermission({key: "updateTeam", justForAdmin: true}),
    READ_TEAM: createPermission({key: "readTeam", justForAdmin: true}),
    DELETE_TEAM: createPermission({key: "deleteTeam", justForAdmin: true}),

    /* Stadiums */
    CREATE_STADIUM: createPermission({key: "createStadium", justForAdmin: true}),
    UPDATE_STADIUM: createPermission({key: "updateStadium", justForAdmin: true}),
    READ_STADIUM: createPermission({key: "readStadium", justForAdmin: true}),
    DELETE_STADIUM: createPermission({key: "deleteStadium", justForAdmin: true}),

    /* Contact Submissions */
    READ_CONTACT_SUBMISSION: createPermission({key: "readContactSubmission", justForAdmin: true}),
    DELETE_CONTACT_SUBMISSION: createPermission({key: "deleteContactSubmission", justForAdmin: true}),

    /* Newsletter Subscriptions */
    READ_NEWSLETTER_SUBSCRIPTION: createPermission({key: "readNewsletterSubscription", justForAdmin: true}),
    DELETE_NEWSLETTER_SUBSCRIPTION: createPermission({key: "deleteNewsletterSubscription", justForAdmin: true}),
} as const;

export default Permissions;

/* Labels */
export const PermissionLabels = {
    /* Core */
    [Permissions.LOGIN_TO_SYSTEM.key]: {
        ara: "تسجيل الدخول للنظام",
        eng: "Login to system",
        heb: "התחברות למערכת",
    },

    /* System Settings */
    [Permissions.READ_SYSTEM_SETTINGS.key]: {
        ara: "قراءة إعدادات النظام",
        eng: "Read system settings",
        heb: "קריאת הגדרות המערכת",
    },
    [Permissions.UPDATE_SYSTEM_SETTINGS.key]: {
        ara: "تحديث إعدادات النظام",
        eng: "Update system settings",
        heb: "עדכון הגדרות המערכת",
    },

    /* Users */
    [Permissions.CREATE_USERS.key]: {
        ara: "إنشاء مستخدمين",
        eng: "Create users",
        heb: "יצירת משתמשים",
    },
    [Permissions.UPDATE_USERS.key]: {
        ara: "تحديث المستخدمين",
        eng: "Update users",
        heb: "עדכון משתמשים",
    },
    [Permissions.READ_USERS.key]: {
        ara: "قراءة المستخدمين",
        eng: "Read users",
        heb: "קריאת משתמשים",
    },
    [Permissions.DELETE_USERS.key]: {
        ara: "حذف المستخدمين",
        eng: "Delete users",
        heb: "מחיקת משתמשים",
    },

    /* Users Roles */
    [Permissions.CREATE_USERS_ROLES.key]: {
        ara: "إنشاء أدوار المستخدمين",
        eng: "Create user roles",
        heb: "יצירת תפקידי משתמשים",
    },
    [Permissions.UPDATE_USERS_ROLES.key]: {
        ara: "تحديث أدوار المستخدمين",
        eng: "Update user roles",
        heb: "עדכון תפקידי משתמשים",
    },
    [Permissions.READ_USERS_ROLES.key]: {
        ara: "قراءة أدوار المستخدمين",
        eng: "Read user roles",
        heb: "קריאת תפקידי משתמשים",
    },
    [Permissions.DELETE_USERS_ROLES.key]: {
        ara: "حذف أدوار المستخدمين",
        eng: "Delete user roles",
        heb: "מחיקת תפקידי משתמשים",
    },

    /* Slider */
    [Permissions.CREATE_SLIDER.key]: {
        ara: "إنشاء سلايدر",
        eng: "Create slider",
        heb: "יצירת סליידר",
    },
    [Permissions.UPDATE_SLIDER.key]: {
        ara: "تحديث السلايدر",
        eng: "Update slider",
        heb: "עדכון סליידר",
    },
    [Permissions.READ_SLIDER.key]: {
        ara: "عرض السلايدر",
        eng: "View slider",
        heb: "צפייה בסליידר",
    },
    [Permissions.DELETE_SLIDER.key]: {
        ara: "حذف السلايدر",
        eng: "Delete slider",
        heb: "מחיקת סליידר",
    },

    /* Slider Slide */
    [Permissions.CREATE_SLIDER_SLIDE.key]: {
        ara: "إنشاء شريحة السلايدر",
        eng: "Create slider slide",
        heb: "יצירת שקופית בסליידר",
    },
    [Permissions.UPDATE_SLIDER_SLIDE.key]: {
        ara: "تحديث شريحة السلايدر",
        eng: "Update slider slide",
        heb: "עדכון שקופית בסליידר",
    },
    [Permissions.READ_SLIDER_SLIDE.key]: {
        ara: "عرض شريحة السلايدر",
        eng: "View slider slide",
        heb: "צפייה בשקופית בסליידר",
    },
    [Permissions.DELETE_SLIDER_SLIDE.key]: {
        ara: "حذف شريحة السلايدر",
        eng: "Delete slider slide",
        heb: "מחיקת שקופית בסליידר",
    },

    /* PostCategory */
    [Permissions.CREATE_POST_CATEGORY.key]: {
        ara: "إنشاء تصنيف منشورات",
        eng: "Create post category",
        heb: "יצירת קטגוריית פוסטים",
    },
    [Permissions.UPDATE_POST_CATEGORY.key]: {
        ara: "تحديث تصنيف منشورات",
        eng: "Update post category",
        heb: "עדכון קטגוריית פוסטים",
    },
    [Permissions.READ_POST_CATEGORY.key]: {
        ara: "عرض تصنيفات المنشورات",
        eng: "View post categories",
        heb: "צפייה בקטגוריות פוסטים",
    },
    [Permissions.DELETE_POST_CATEGORY.key]: {
        ara: "حذف تصنيف منشورات",
        eng: "Delete post category",
        heb: "מחיקת קטגוריית פוסטים",
    },

    /* Post */
    [Permissions.CREATE_POST.key]: {
        ara: "إنشاء منشور",
        eng: "Create post",
        heb: "יצירת פוסט",
    },
    [Permissions.UPDATE_POST.key]: {
        ara: "تحديث منشور",
        eng: "Update post",
        heb: "עדכון פוסט",
    },
    [Permissions.READ_POST.key]: {
        ara: "عرض المنشورات",
        eng: "View posts",
        heb: "צפייה בפוסטים",
    },
    [Permissions.DELETE_POST.key]: {
        ara: "حذف منشور",
        eng: "Delete post",
        heb: "מחיקת פוסט",
    },

    /* MatchHighlight */
    [Permissions.CREATE_MATCH_HIGHLIGHT.key]: {
        ara: "إنشاء ملخص مباراة",
        eng: "Create match highlight",
        heb: "יצירת תקציר משחק",
    },
    [Permissions.UPDATE_MATCH_HIGHLIGHT.key]: {
        ara: "تحديث ملخص مباراة",
        eng: "Update match highlight",
        heb: "עדכון תקציר משחק",
    },
    [Permissions.READ_MATCH_HIGHLIGHT.key]: {
        ara: "عرض ملخصات المباريات",
        eng: "View match highlights",
        heb: "צפייה בתקצירי משחק",
    },
    [Permissions.DELETE_MATCH_HIGHLIGHT.key]: {
        ara: "حذف ملخص مباراة",
        eng: "Delete match highlight",
        heb: "מחיקת תקציר משחק",
    },

    /* Player (club players) */
    [Permissions.CREATE_PLAYER.key]: {
        ara: "إنشاء لاعب",
        eng: "Create player",
        heb: "יצירת שחקן",
    },
    [Permissions.UPDATE_PLAYER.key]: {
        ara: "تحديث لاعب",
        eng: "Update player",
        heb: "עדכון שחקן",
    },
    [Permissions.READ_PLAYER.key]: {
        ara: "عرض اللاعبين",
        eng: "View players",
        heb: "צפייה בשחקנים",
    },
    [Permissions.DELETE_PLAYER.key]: {
        ara: "حذف لاعب",
        eng: "Delete player",
        heb: "מחיקת שחקן",
    },
    [Permissions.CREATE_TEAM.key]: {
        ara: "إنشاء نادٍ",
        eng: "Create team",
        heb: "יצירת קבוצה",
    },
    [Permissions.UPDATE_TEAM.key]: {
        ara: "تحديث نادٍ",
        eng: "Update team",
        heb: "עדכון קבוצה",
    },
    [Permissions.READ_TEAM.key]: {
        ara: "عرض النادي",
        eng: "View team",
        heb: "צפייה בקבוצה",
    },
    [Permissions.DELETE_TEAM.key]: {
        ara: "حذف نادٍ",
        eng: "Delete team",
        heb: "מחיקת קבוצה",
    },
    [Permissions.CREATE_STADIUM.key]: {
        ara: "إنشاء ملعبٍ",
        eng: "Create stadium",
        heb: "יצירת אצטדיון",
    },
    [Permissions.UPDATE_STADIUM.key]: {
        ara: "تعديل ملعبٍ",
        eng: "Update stadium",
        heb: "עדכון אצטדיון",
    },
    [Permissions.READ_STADIUM.key]: {
        ara: "عرض الملاعب",
        eng: "View stadiums",
        heb: "צפייה באצטדיונים",
    },
    [Permissions.DELETE_STADIUM.key]: {
        ara: "حذف ملعبٍ",
        eng: "Delete stadium",
        heb: "מחיקת אצטדיון",
    },
    [Permissions.READ_CONTACT_SUBMISSION.key]: {
        ara: "عرض رسائل اتصل بنا",
        eng: "View contact submissions",
        heb: "צפייה בפניות צור קשר",
    },
    [Permissions.DELETE_CONTACT_SUBMISSION.key]: {
        ara: "حذف رسالة اتصل بنا",
        eng: "Delete contact submission",
        heb: "מחיקת פנייה בטופס",
    },

    [Permissions.READ_NEWSLETTER_SUBSCRIPTION.key]: {
        ara: "عرض اشتراكات النشرة",
        eng: "View newsletter subscriptions",
        heb: "צפייה במנויי הניוזלטר",
    },
    [Permissions.DELETE_NEWSLETTER_SUBSCRIPTION.key]: {
        ara: "حذف اشتراك نشرة",
        eng: "Delete newsletter subscription",
        heb: "מחיקת מנוי ניוזלטר",
    },
};
