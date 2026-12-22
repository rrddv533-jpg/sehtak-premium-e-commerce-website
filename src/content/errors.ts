/** Kept apart from the editable dictionary: this copy has to work when the database does not. */
export const DICT = {
  en: { title: "SOMETHING\nBROKE.", body: "It's on our side. Your cart is safe.", retry: "Try again", home: "Home" },
  ar: { title: "صار\nخلل.", body: "المشكلة من عندنا، وسلتك محفوظة.", retry: "حاول مجدداً", home: "الرئيسية" },
} as const;
