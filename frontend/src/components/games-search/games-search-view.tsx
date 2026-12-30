import { TeamBanner } from "@/components/ui/banner/team-banner";
import { edgeLegend, GameCard } from "@/components/ui/game-card";
import { MoreLink } from "@/components/ui/links/more-link";
import { SiteLink } from "@/components/ui/links/site-link";
import { PageColumn } from "@/components/ui/page-column";
import { pill } from "@/components/ui/pill";
import { SectionCard } from "@/components/ui/section-card";
import { ListWait } from "@/components/ui/waiting/list-wait";
import { gamesSlides } from "@/lib/games-search/banner";
import { cardId, type GamesSearchModel } from "@/lib/games-search/model";
import {
  FAIL_TITLE,
  FULL_TEXT,
  GAMES_SECTION,
  NONE_CLEAR,
  NONE_TITLE,
  SEARCH_TITLE,
  WAIT_TEXT,
} from "@/lib/games-search/words";
import { FAIL_FILTERED_TEXT } from "@/lib/labels";
import styles from "./games-search-view.module.css";
import { guideDrawings } from "./guide";
import { Facts, FoundRecord } from "./results";
import { SearchBox } from "./search-box";
import { SearchProvider } from "./search-context";
import { SortSelect } from "./sort-select";

/** The game search under the header: the banner that teaches it, the sentence box, the record,
 * three games and the cards. */
export function GamesSearchView({ model }: { model: GamesSearchModel }) {
  const { filters, cards, more } = model;
  const crumbs = [
    { key: "games", label: "משחקים", href: null, plain: true },
    { key: "search", label: SEARCH_TITLE, href: null, plain: true },
  ];
  return (
    <>
      <TeamBanner
        slides={gamesSlides()}
        drawings={guideDrawings()}
        crumbs={crumbs}
        label="באנר חיפוש המשחקים"
      />
      <PageColumn className={styles.page}>
        <h1 id="results" className={styles.title}>
          {SEARCH_TITLE}
        </h1>
        <SearchProvider filters={filters} names={model.names}>
          <SearchBox choices={model.choices} />
          <div className={styles.results}>
            <FoundRecord record={model.record} />
            <Facts facts={model.facts} />
            <SectionCard id="games" title={GAMES_SECTION} fold={false} legend={edgeLegend(cards)}>
              <div className={styles.line}>
                <p role="status" className={styles.found}>
                  {model.found}
                </p>
                <SortSelect />
              </div>
              {/* The count and the order stand outside: they keep the focus and are announced. */}
              <ListWait
                text={WAIT_TEXT}
                failure={{ title: FAIL_TITLE, text: FAIL_FILTERED_TEXT }}
                keep={["show"]}
              >
                <div className={styles.list}>
                  {cards.length === 0 ? (
                    <div className={styles.none}>
                      <p>{NONE_TITLE}</p>
                      {model.clearHref !== null && (
                        <SiteLink href={model.clearHref} scroll={false} className={pill("accent")}>
                          {NONE_CLEAR}
                        </SiteLink>
                      )}
                    </div>
                  ) : (
                    <ul className={styles.cards}>
                      {cards.map((card, index) => (
                        <li key={card.id} id={cardId(index)} tabIndex={-1}>
                          <GameCard card={card} />
                        </li>
                      ))}
                    </ul>
                  )}
                  {more !== null && (
                    <div className={styles.more}>
                      <MoreLink href={more.href} focusId={more.focusId} className={pill("accent")}>
                        {more.text}
                      </MoreLink>
                    </div>
                  )}
                  {model.full && <p className={styles.full}>{FULL_TEXT}</p>}
                </div>
              </ListWait>
            </SectionCard>
          </div>
        </SearchProvider>
      </PageColumn>
    </>
  );
}
