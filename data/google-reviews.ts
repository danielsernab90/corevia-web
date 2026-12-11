/**
 * Manually maintained Google Business Profile reviews.
 * Not live-synchronized — update this file when new eligible reviews are approved.
 */

export type ReviewLanguage = "en" | "es";

export type GoogleReview = {
  id: string;
  reviewerName: string;
  rating: 1 | 2 | 3 | 4 | 5;
  originalLanguage: ReviewLanguage;
  /** Exact original wording from Google. */
  originalText: string;
  /** Approved Spanish display text (original or supplied translation). */
  textEs: string;
  /** Approved English display text (original or supplied translation). */
  textEn: string;
  /**
   * Only `true` reviews render publicly.
   * Affiliated / unconfirmed endorsements must stay unpublished.
   */
  eligible: boolean;
  /** Optional reason kept for maintainers (never rendered). */
  eligibilityNote?: string;
  /** Individual Google review permalink when available. */
  googleReviewUrl?: string;
  /** Optional approved reviewer image path under /public. */
  reviewerImageSrc?: string;
  /** Optional verified publication date (ISO). Do not invent. */
  publishedAt?: string;
};

export const GOOGLE_BUSINESS_PROFILE_URL =
  "https://share.google/BJU1Xubf97DlNY8vh" as const;

export const GOOGLE_LEAVE_REVIEW_URL =
  "https://g.page/r/CVsilQCdo03uEBM/review" as const;

export const googleReviews: readonly GoogleReview[] = [
  {
    id: "luis-holland",
    reviewerName: "Luis Holland",
    rating: 5,
    originalLanguage: "en",
    originalText:
      "CoreVia Software provides valuable information and innovative technology solutions for businesses. Their focus on custom software development, web design, artificial intelligence, and business automation shows their commitment to helping companies grow and improve their operations. Their resources are informative, practical, and easy to understand. I appreciate their modern approach to technology and their dedication to helping businesses succeed. Highly recommended!",
    textEn:
      "CoreVia Software provides valuable information and innovative technology solutions for businesses. Their focus on custom software development, web design, artificial intelligence, and business automation shows their commitment to helping companies grow and improve their operations. Their resources are informative, practical, and easy to understand. I appreciate their modern approach to technology and their dedication to helping businesses succeed. Highly recommended!",
    textEs:
      "CoreVia Software proporciona información valiosa y soluciones tecnológicas innovadoras para las empresas. Su enfoque en el desarrollo de software a medida, el diseño web, la inteligencia artificial y la automatización empresarial demuestra su compromiso con ayudar a las empresas a crecer y mejorar sus operaciones. Sus recursos son informativos, prácticos y fáciles de entender. Valoro su enfoque moderno de la tecnología y su dedicación a ayudar a las empresas a alcanzar el éxito. ¡Muy recomendados!",
    eligible: true,
  },
  {
    id: "sandra-barrera",
    reviewerName: "Sandra Barrera",
    rating: 4,
    originalLanguage: "es",
    originalText:
      "Me gusta mucho la propuesta de CoreVia Software. Su página web tiene una presentación moderna, profesional y muy bien organizada. Ofrecen soluciones tecnológicas innovadoras que pueden ayudar a pequeños y grandes negocios a crecer, modernizarse y optimizar sus procesos. También me parece excelente que compartan información educativa y que ofrezcan sus servicios tanto en español como en inglés. ¡Muchos éxitos y bendiciones en sus proyectos!",
    textEs:
      "Me gusta mucho la propuesta de CoreVia Software. Su página web tiene una presentación moderna, profesional y muy bien organizada. Ofrecen soluciones tecnológicas innovadoras que pueden ayudar a pequeños y grandes negocios a crecer, modernizarse y optimizar sus procesos. También me parece excelente que compartan información educativa y que ofrezcan sus servicios tanto en español como en inglés. ¡Muchos éxitos y bendiciones en sus proyectos!",
    textEn:
      "I really like CoreVia Software's approach. Their website has a modern, professional, and very well-organized presentation. They offer innovative technology solutions that can help small and large businesses grow, modernize, and optimize their processes. I also think it's excellent that they share educational information and offer their services in both Spanish and English. Wishing them much success and many blessings in their projects!",
    eligible: true,
  },
  {
    id: "johana-arcila",
    reviewerName: "Johana Arcila",
    rating: 5,
    originalLanguage: "es",
    originalText:
      "Una excelente empresa, con un servicio de calidad, personalizado y fácil de entender. Siempre están atentos a las necesidades del cliente, brindan soluciones y acompañamiento oportuno. Da gusto trabajar con empresas tan comprometidas. ¡Súper recomendados!",
    textEs:
      "Una excelente empresa, con un servicio de calidad, personalizado y fácil de entender. Siempre están atentos a las necesidades del cliente, brindan soluciones y acompañamiento oportuno. Da gusto trabajar con empresas tan comprometidas. ¡Súper recomendados!",
    textEn:
      "An excellent company offering high-quality, personalized, and easy-to-understand service. They are always attentive to customer needs, providing solutions and timely support. It is a pleasure to work with such committed companies. Highly recommended!",
    eligible: false,
    eligibilityNote:
      "CoreVia sales and customer-care team member — withhold as independent endorsement until eligibility is confirmed.",
  },
] as const;

export function getEligibleGoogleReviews(): GoogleReview[] {
  return googleReviews.filter((review) => review.eligible);
}

export function getReviewerInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}
