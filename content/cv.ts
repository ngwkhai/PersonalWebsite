/**
 * Single source of truth for everything factual about Khai.
 *
 * Three consumers read this file, which is why it is typed data and not JSX:
 *   1. the UI (hero, education, experience, contact)
 *   2. scripts/build-knowledge.ts, which chunks + embeds it for the agent
 *   3. the tailored-CV PDF generator
 *
 * If a fact is not here or in content/projects/*.mdx, the agent must not claim it.
 */

export type Locale = 'en' | 'vi' | 'fr';

/** Prose that differs per locale. Identifiers, metrics and names never do. */
export type Localized = Readonly<Record<Locale, string>>;

export interface Social {
  readonly label: string;
  readonly href: string;
  readonly handle: string;
  /** Shown in the footer/contact rail. Hidden entries stay available to the agent. */
  readonly primary: boolean;
}

export interface Institution {
  readonly organisation: string;
  readonly role: Localized;
  readonly start: string;
  readonly end: string | null;
  /** Empty where the repository has no logo for the organisation. */
  readonly logo: string;
  readonly detail: readonly Localized[];
  /** Groups the entry inside Experience. Defaults to work. */
  readonly kind?: 'work' | 'research';
}

export interface SkillGroup {
  readonly id: string;
  readonly label: Localized;
  readonly items: readonly string[];
}

export const profile = {
  /**
   * Given names first and without diacritics, as an English or French reader
   * expects and as his CV writes it. Vietnamese readers see `nameVi`; use
   * `displayName` rather than choosing between them by hand.
   */
  name: 'Dinh Khai Nguyen',
  nameVi: 'Nguyễn Đình Khải',
  /** The family-first order without diacritics, which people also search for. */
  nameAlt: 'Nguyen Dinh Khai',
  /** Rendered as three stacked lines in the hero, as on the previous site. */
  nameLines: ['Dinh', 'Khai', 'Nguyen'] as const,
  headline: {
    en: 'AI Researcher · AI Engineer',
    vi: 'Nghiên cứu viên AI · Kỹ sư AI',
    fr: 'Chercheur en IA · Ingénieur en IA',
  } satisfies Localized,
  location: {
    en: 'Hanoi, Vietnam',
    vi: 'Hà Nội, Việt Nam',
    fr: 'Hanoï, Vietnam',
  } satisfies Localized,
  /**
   * Deliberately not a mailto address: the previous site published no email and
   * routed everything through the contact form. Set CONTACT_EMAIL in the
   * environment to enable direct mail.
   */
  contactNote: {
    en: 'Whenever you want to contact me, please email me and I will reply.',
    vi: 'Bất cứ khi nào bạn muốn liên hệ, hãy gửi email cho tôi và tôi sẽ phản hồi.',
    fr: 'Pour toute demande, envoyez-moi un e-mail et je vous répondrai dans les plus brefs délais.',
  } satisfies Localized,
  bio: {
    en: 'Based in Vietnam, I am an AI researcher and AI engineer with a strong passion for artificial intelligence and data-driven technologies. My academic background in computer science and hands-on experience with projects in machine learning, deep learning, natural language processing, and financial technology have equipped me with both theoretical knowledge and practical skills. I have worked on projects ranging from image recognition and fraud detection to building intelligent chatbots and real-time systems. This journey has given me valuable expertise in data analysis, programming, and problem-solving. I am deeply motivated to create AI solutions that not only advance technology but also deliver real-world impact. Innovation, continuous learning, and pushing the boundaries of what AI can achieve are at the core of my work, and I aspire to build impactful projects that shape the future of intelligent systems.',
    vi: 'Sống và làm việc tại Việt Nam, tôi là một nghiên cứu viên và kỹ sư AI với niềm đam mê mạnh mẽ dành cho trí tuệ nhân tạo và các công nghệ dựa trên dữ liệu. Nền tảng học thuật về khoa học máy tính cùng kinh nghiệm thực chiến qua các dự án học máy, học sâu, xử lý ngôn ngữ tự nhiên và công nghệ tài chính đã cho tôi cả chiều sâu lý thuyết lẫn kỹ năng triển khai. Tôi đã làm việc với những bài toán trải rộng từ nhận dạng ảnh, phát hiện gian lận cho tới xây dựng chatbot thông minh và hệ thống thời gian thực. Hành trình đó mang lại cho tôi kinh nghiệm quý giá về phân tích dữ liệu, lập trình và giải quyết vấn đề. Tôi luôn được thôi thúc bởi mong muốn tạo ra những giải pháp AI không chỉ tiến bộ về mặt công nghệ mà còn tạo tác động thật trong đời sống. Đổi mới, học hỏi không ngừng và mở rộng giới hạn của những gì AI có thể làm là cốt lõi trong công việc của tôi.',
    fr: 'Basé au Vietnam, je suis chercheur et ingénieur en intelligence artificielle, passionné par les technologies guidées par les données. Mon parcours académique en informatique et mon expérience pratique en apprentissage automatique, deep learning, traitement du langage naturel et fintech m’ont permis d’acquérir une solide rigueur théorique et opérationnelle. J’ai mené des projets variés allant de la vision par ordinateur et la détection de fraudes aux agents conversationnels et systèmes temps réel. Mon objectif est de bâtir des solutions d’IA créant un impact mesurable et durable.',
  } satisfies Localized,
} as const;

/**
 * The PDF CVs, built from cv/ by `pnpm cv` (scripts/build-cv.ts). The one-page
 * CV is curated by hand; the full one is generated from this file, the
 * achievements and the project frontmatter. There is no French CV, so a French
 * reader is offered the English one, and the link says so.
 */
export const cvFiles = {
  short: {
    en: '/cv/Nguyen-Dinh-Khai-CV-en.pdf',
    vi: '/cv/Nguyen-Dinh-Khai-CV-vi.pdf',
    fr: '/cv/Nguyen-Dinh-Khai-CV-en.pdf',
  },
  full: {
    en: '/cv/Nguyen-Dinh-Khai-CV-en-full.pdf',
    vi: '/cv/Nguyen-Dinh-Khai-CV-vi-full.pdf',
    fr: '/cv/Nguyen-Dinh-Khai-CV-en-full.pdf',
  },
} as const satisfies Record<'short' | 'full', Localized>;

/** The name as a reader of `locale` writes it. */
export function displayName(locale: Locale): string {
  return locale === 'vi' ? profile.nameVi : profile.name;
}

export const socials: readonly Social[] = [
  { label: 'GitHub', href: 'https://github.com/ngwkhai', handle: 'ngwkhai', primary: true },
  {
    label: 'Kaggle',
    href: 'https://www.kaggle.com/ngwdinhkhai',
    handle: 'ngwdinhkhai',
    primary: true,
  },
  {
    label: 'Facebook',
    href: 'https://www.facebook.com/ngw.dinh.khai/',
    handle: 'ngw.dinh.khai',
    primary: false,
  },
  {
    label: 'Instagram',
    href: 'https://www.instagram.com/ngw.dinh.khai/',
    handle: 'ngw.dinh.khai',
    primary: false,
  },
];

export const education: readonly Institution[] = [
  {
    organisation: 'VNU University of Engineering and Technology',
    role: {
      en: 'Bachelor of Artificial Intelligence',
      vi: 'Cử nhân Trí tuệ Nhân tạo',
      fr: 'Licence en Intelligence Artificielle',
    },
    start: '2023-08',
    end: null,
    logo: '/img/vnu-university-logo.avif',
    detail: [{ en: 'GPA: 3.61/4', vi: 'GPA: 3.61/4', fr: 'Moyenne : 3.61/4' }],
  },
];

/**
 * Newest first, by start date. Each role at one organisation is its own entry,
 * so the dates and the duties of every step stay exact.
 */
export const experience: readonly Institution[] = [
  {
    organisation: 'VinSmart Future',
    role: {
      en: 'AI Application Engineer',
      vi: 'Chuyên viên Ứng dụng AI',
      fr: 'Ingénieur en applications d’IA',
    },
    start: '2026-11',
    end: null,
    logo: '/img/vinsmart-future-logo.avif',
    detail: [
      {
        en: 'Take on in-depth AI data work and own its quality control, ensuring every dataset meets the required standard before it is put to use.',
        vi: 'Đảm nhận mảng dữ liệu AI chuyên sâu và chịu trách nhiệm kiểm soát chất lượng dữ liệu, bảo đảm mỗi bộ dữ liệu đều đạt chuẩn trước khi được đưa vào khai thác.',
        fr: 'Prise en charge approfondie des données d’IA et responsabilité de leur contrôle qualité, afin que chaque jeu de données réponde aux exigences avant son exploitation.',
      },
      {
        en: 'Support the management of a twelve-person team, helping keep its work on schedule and up to standard.',
        vi: 'Hỗ trợ quản lý đội ngũ 12 thành viên, góp phần giữ vững tiến độ và chất lượng công việc chung của nhóm.',
        fr: 'Appui à l’encadrement d’une équipe de douze personnes, en veillant au respect des délais et de la qualité du travail.',
      },
    ],
  },
  {
    organisation: 'VinSmart Future',
    role: {
      en: 'Junior AI Application Engineer',
      vi: 'Kỹ sư tập sự Ứng dụng AI',
      fr: 'Ingénieur junior en applications d’IA',
    },
    start: '2026-09',
    end: '2026-11',
    logo: '/img/vinsmart-future-logo.avif',
    detail: [
      {
        en: 'Carried out data quality control, reviewing data against the required standard and making sure it met requirements before it was put to use.',
        vi: 'Thực hiện kiểm soát chất lượng dữ liệu: rà soát, đối chiếu với tiêu chuẩn đề ra và bảo đảm dữ liệu đạt yêu cầu trước khi đưa vào sử dụng.',
        fr: 'Contrôle de la qualité des données : vérification au regard des exigences fixées avant toute utilisation.',
      },
      {
        en: 'Supported the day-to-day management of a six-person team.',
        vi: 'Hỗ trợ quản lý đội ngũ 6 thành viên trong công việc hằng ngày.',
        fr: 'Appui à la gestion quotidienne d’une équipe de six personnes.',
      },
    ],
  },
  {
    organisation: 'VinSmart Future',
    role: { en: 'AI Intern', vi: 'Thực tập sinh AI', fr: 'Stagiaire en IA' },
    start: '2026-05',
    end: '2026-08',
    logo: '/img/vinsmart-future-logo.avif',
    detail: [
      {
        en: 'Built the data collection and quality-control pipeline for a travel dataset: crawling and ingestion through to the verification pass that decides what is fit to keep.',
        vi: 'Xây dựng pipeline thu thập và kiểm soát chất lượng dữ liệu du lịch: từ khâu thu thập, nạp dữ liệu cho tới bước rà soát, xác minh để quyết định dữ liệu nào đủ điều kiện giữ lại.',
        fr: 'Conception et déploiement du pipeline de collecte et contrôle qualité pour des données touristiques : du web-scraping à l’ingestion et la validation.',
      },
    ],
  },
  {
    organisation: 'Viettel Networks',
    role: { en: 'AI Intern', vi: 'Thực tập sinh AI', fr: 'Stagiaire en IA' },
    start: '2025-09',
    end: '2026-01',
    logo: '/img/viettel-networks-logo.avif',
    detail: [
      {
        en: 'Research on generating structured project layouts from natural-language specifications, addressing the structural blindness large language models show on hierarchical output.',
        vi: 'Nghiên cứu sinh cấu trúc dự án từ đặc tả bằng ngôn ngữ tự nhiên, xử lý hiện tượng "mù cấu trúc" của các mô hình ngôn ngữ lớn khi phải sinh ra kết quả phân cấp.',
        fr: 'Recherche sur la génération de structures de projet à partir de spécifications en langage naturel, résolvant les limites hiérarchiques des grands modèles de langage.',
      },
      {
        en: 'Built the training set and the evaluation metric for the task, and fine-tuned compact open models with LoRA and a loss function aligned to that metric.',
        vi: 'Xây dựng tập dữ liệu huấn luyện và bộ chỉ số đánh giá cho bài toán, tinh chỉnh các mô hình mở nhỏ gọn bằng LoRA cùng một hàm mất mát thiết kế đồng bộ với bộ chỉ số đó.',
        fr: 'Création du jeu d’entraînement et de la métrique d’évaluation, et affinage de modèles ouverts compacts par LoRA avec une fonction de perte optimisée.',
      },
    ],
  },
  {
    organisation: 'NLP Lab',
    kind: 'research',
    role: { en: 'Member', vi: 'Thành viên', fr: 'Membre' },
    start: '2025-06',
    end: null,
    logo: '/img/nlp-lab-logo.avif',
    detail: [
      {
        en: 'Participated in research and development activities in natural language processing, including exploring AI models, experimenting with text data, and contributing ideas to group projects.',
        vi: 'Tham gia các hoạt động nghiên cứu và phát triển trong lĩnh vực xử lý ngôn ngữ tự nhiên, bao gồm khảo sát các mô hình AI, thực nghiệm trên dữ liệu văn bản và đóng góp ý tưởng cho các dự án nhóm.',
        fr: 'Participation aux activités de R&D en traitement du langage naturel : exploration de modèles d’IA, expérimentations textuelles et contributions aux projets de recherche.',
      },
    ],
  },
];

export const leadership: readonly Institution[] = [
  {
    organisation: 'Institute for Artificial Intelligence',
    role: {
      en: 'Class Vice-President & Executive Committee Member',
      vi: 'Lớp phó & Thành viên Ban Chấp hành',
      fr: 'Délégué adjoint & Membre du comité exécutif',
    },
    start: '2024-09',
    end: null,
    logo: '/img/uet-ai-logo.avif',
    detail: [
      {
        en: 'Served as Class Vice-President and an active member of the Executive Committee, coordinating student projects, organizing meetings, and contributing to strategic planning within the institute.',
        vi: 'Đảm nhiệm vai trò lớp phó và thành viên tích cực của Ban Chấp hành, điều phối các dự án sinh viên, tổ chức họp và tham gia hoạch định chiến lược của viện.',
        fr: 'Coordination de projets étudiants, animation de réunions et participation aux orientations stratégiques de l’institut.',
      },
    ],
  },
];

/**
 * Derived from what the projects actually demonstrate — every entry here is
 * evidenced by at least one case study in content/projects.
 */
export const skills: readonly SkillGroup[] = [
  {
    id: 'ml',
    label: { en: 'Machine Learning', vi: 'Học máy', fr: 'Apprentissage automatique' },
    items: [
      'PyTorch',
      'Transformer',
      'Seq2Seq',
      'YOLOv5 / YOLOv1',
      'CBAM',
      'XGBoost',
      'SMOTE / ADASYN',
      'scikit-learn',
    ],
  },
  {
    id: 'nlp',
    label: { en: 'NLP', vi: 'Xử lý ngôn ngữ tự nhiên', fr: 'Traitement du langage naturel' },
    items: ['Vietnamese NLP', 'Diacritic restoration', 'BLEU / ChrF++', 'Sentiment classification'],
  },
  {
    id: 'systems',
    label: {
      en: 'Systems & Deployment',
      vi: 'Hệ thống & Triển khai',
      fr: 'Systèmes & Déploiement',
    },
    items: ['FastAPI', 'Docker', 'PostgreSQL', 'React', 'Apache Spark', 'Apache Hadoop'],
  },
  {
    id: 'perf',
    label: {
      en: 'Inference & Performance',
      vi: 'Suy luận & Hiệu năng',
      fr: 'Inférence & Performance',
    },
    items: [
      'TensorRT',
      'ONNX Runtime',
      'TorchScript',
      'torch.compile',
      'FP16 / INT8',
      'CUDA profiling',
    ],
  },
];
