// The one-page CV, in English.
//
// Every claim here comes from the website's own data, which Khai has
// checked: content/cv.ts, content/achievements.ts and the project
// frontmatter in content/projects/en. Shorten wording freely; never add a
// claim that is not there.
#import "template.typ": *
#import "contacts.typ": contacts

#show: cv.with(max-pages: 1, name: "Dinh Khai Nguyen", contacts: contacts("en"))

#section("Summary", after: "header")
#paragraph[
  AI Application Engineer at VinSmart Future, working on AI data and its quality control, with research experience in natural language processing and LLM fine-tuning, and AI products built and deployed end to end. Over the next 3–5 years, my objective is to take on technical leadership or project management roles and to make long-term contributions to the growth of the company.
]

#section("Education", after: "text")
#entry(
  strong[VNU University of Engineering and Technology],
  start: "Aug 2023",
  end: "Present",
  rows: (lines(([Bachelor of Artificial Intelligence #h(4mm) GPA: *3.61/4*],)),),
  first: gap.line + 0.6mm,
  lead: gap.rule-first,
)

#section("Experience")
#employer(
  "VinSmart Future",
  lead: gap.rule-first,
  roles: (
    (
      title: "AI Application Engineer",
      start: "Nov 2026",
      end: "Present",
      lines: ([Take on in-depth AI data work and own its *quality control*, ensuring every dataset meets the required standard; support the management of a *12-person team*.],),
    ),
    (
      title: "Junior AI Application Engineer",
      start: "Sep 2026",
      end: "Nov 2026",
      lines: ([Carried out *data quality control*, reviewing data against the required standard before use; supported the management of a *six-person team*.],),
    ),
    (
      title: "AI Intern",
      start: "May 2026",
      end: "Aug 2026",
      lines: ([Built the *data collection and quality-control pipeline* for a travel dataset, from crawling and ingestion to the verification pass.],),
    ),
  ),
)
#employer(
  "Viettel Networks",
  start: "Sep 2025",
  end: "Jan 2026",
  roles: (
    (
      title: "AI Intern",
      start: none,
      end: none,
      lines: (
        [Researched generating *structured project layouts* from natural-language specifications, addressing the structural blindness of LLMs on hierarchical output.],
        [Built the training set and evaluation metric, and fine-tuned compact open models with *LoRA* and a loss aligned to that metric.],
      ),
    ),
  ),
)

#section("Projects")
#project(
  "ResearchMap AI",
  role: "Solo",
  url: "https://researchmap.ngwkhai.com",
  start: "2026",
  lead: gap.rule-first,
  items: (
    [Built the full product solo: a FastAPI backend on PostgreSQL with pgvector, a React frontend, Google OAuth and TOTP sign-in, quotas and an admin panel.],
    [Designed the analysis pipeline: an LLM plans OpenAlex queries, papers are clustered with KMeans, and gaps come from topics that share no papers.],
    [Built an *agentic RAG* chat (7 tools, at most 4 rounds) that cites only retrieved papers: *36/36* cited papers verified real, retrieval precision\@5 *0.867*.],
  ),
  technologies: [Python, FastAPI, PostgreSQL, pgvector, scikit-learn, OpenAI API, React, TypeScript, Cloud Run.],
)
#project(
  "TaxMate AI",
  role: "Team lead (team of 4)",
  url: "https://taxmate.ngwkhai.com",
  start: "2026",
  items: (
    [Led a four-person team building four cores (Legal RAG, Risk, Graph, Optimization); set scope and releases, and integrated them into one product.],
    [Rebuilt legal retrieval with *BM25* over Vietnamese syllable pairs, citing only retrieved chunks: recall\@5 rose from 32 to *52 of 56* questions.],
    [Built the Risk core, multi-tenant auth on Supabase, and dev and production deployments on Cloud Run through GitHub Actions.],
  ),
  technologies: [Python, FastAPI, PostgreSQL, Supabase Auth, OpenAI API, React, TypeScript, Cloud Run.],
)
#project(
  "Neural Machine Translation",
  role: "Leader (team of 2)",
  url: "https://github.com/ngwkhai/Neural-Machine-Translation",
  start: "Jun 2025",
  end: "Jul 2025",
  items: (
    [Built the *first large-scale Vietnamese diacritic restoration dataset* (12.5M pairs) and implemented RNN, GRU, LSTM and Transformer *Seq2Seq* from scratch.],
    [Achieved *BLEU 81.31* and *ChrF++ 88.57* with Transformer, significantly outperforming RNN and GRU baselines.],
  ),
  technologies: [Python, PyTorch, NumPy, Pandas, BLEU, ChrF++.],
)
#project(
  "Optimization for AI Inference Engines on GPUs",
  start: "2025",
  items: (
    [Optimized ResNet50 and DistilBERT GPU inference (FP16, INT8, torch.compile, ONNX); CUDA profiling found GEMM and ReLU bottlenecks.],
    [FP16 raised DistilBERT throughput from 305 to 1202 samples/s at batch size 8 (*≈4×*); INT8 (TensorRT) gave *2–5×* with careful calibration.],
  ),
  technologies: [PyTorch, TensorRT, ONNX Runtime, TorchScript, CUDA profiling.],
)

#section("Skills")
#skill-row([Programming], [Python, C/C++, Java, SQL, TypeScript], first: true)
#skill-row([Machine Learning], [PyTorch, Scikit-learn, TensorFlow, Keras, XGBoost, Transformer, Seq2Seq, YOLO, LoRA fine-tuning])
#skill-row([LLM & Retrieval], [OpenAI API, RAG, agentic tool calling, BM25, pgvector, hybrid search])
#skill-row([Systems & Inference], [FastAPI, PostgreSQL, React, Docker, Cloud Run, GitHub Actions, Hadoop, PySpark, TensorRT, ONNX Runtime])
#skill-row([Languages], [Vietnamese: Native, English: Professional])

#section("Honors & Awards")
#table-row([Third Prize, Student Scientific Research Award — Artificial Intelligence, University of Engineering and Technology], [2026], first: true)
#table-row([Third Prize, Student Track — Humanitarian Logistics Hackathon], [2026])
#table-row([Academic Encouragement Scholarship, University of Engineering and Technology], [2023-2024])
#table-row([Second Prize, Thai Nguyen Provincial Excellent Student Contest in Physics], [2023])
#table-row([Third Prize, Thai Nguyen Provincial Excellent Student Contest in Informatics], [2021])
