import { ExternalLink } from "@/components/ui/links/external-link";
import { SectionCard } from "@/components/ui/section-card";
import type { Article } from "@/lib/api/types";
import { ARTICLES_TITLE, articleSite } from "@/lib/labels";
import { ARTICLES_HEADING } from "@/lib/season/section-ids";
import styles from "./articles-section.module.css";

/** "כתבות חיצוניות" (T80): the articles on other sites, each with its site after its title, on one
 * line while it fits (owner, 2026-12-31); the whole row is the link. */
export function ArticlesSection({ articles }: { articles: Article[] }) {
  return (
    <SectionCard id={ARTICLES_HEADING} title={ARTICLES_TITLE} card="flush">
      <ul className={styles.list}>
        {articles.map((article, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list, an address may repeat
          <li key={index} className={styles.row}>
            <ExternalLink href={article.url} className={styles.link}>
              {article.title}
            </ExternalLink>
            {article.source !== null && (
              <span className={styles.source}> {articleSite(article.source)}</span>
            )}
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}
