export type ChunkKind = 'project' | 'post' | 'profile';

/**
 * The languages the corpus is written in. French has an interface but no case
 * studies of its own, so it is not one of them; retrieval maps it to English.
 */
export type CorpusLocale = 'en' | 'vi';

export interface Chunk {
  readonly id: string;
  readonly locale: CorpusLocale;
  readonly kind: ChunkKind;
  /** Human title of the source document, e.g. the project title. */
  readonly title: string;
  /** Heading this chunk sits under, or a synthetic label for profile data. */
  readonly section: string;
  /** Site-relative URL the agent cites. */
  readonly url: string;
  readonly text: string;
  /** Lowercased, diacritic-folded tokens, precomputed for BM25. */
  readonly tokens: readonly string[];
  /** Absent when the index was built without an API key. */
  readonly embedding?: readonly number[];
}

export interface KnowledgeIndex {
  readonly builtAt: string;
  /**
   * Digest of the corpus itself, not of when it was built. Two builds of
   * unchanged content produce the same fingerprint, which is what lets a cache
   * keyed on it survive a redeploy.
   */
  readonly fingerprint: string;
  readonly model: string | null;
  readonly chunks: readonly Chunk[];
  /** Document frequency per token, for BM25 IDF. */
  readonly df: Readonly<Record<string, number>>;
  readonly avgLength: number;
}

export interface Retrieved {
  readonly chunk: Chunk;
  readonly score: number;
}
