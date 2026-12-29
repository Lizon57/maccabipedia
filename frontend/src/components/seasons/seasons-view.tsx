import { TeamBanner } from "@/components/ui/banner/team-banner";
import { BranchHead } from "@/components/ui/branch-head";
import { Cup, CupDefs } from "@/components/ui/cup";
import { cupLegend } from "@/components/ui/cup-legend";
import type { LegendGroup } from "@/components/ui/legend";
import { SiteLink } from "@/components/ui/links/site-link";
import { PageColumn } from "@/components/ui/page-column";
import { pill } from "@/components/ui/pill";
import { ResultSwatch } from "@/components/ui/result-bar";
import { SectionCard } from "@/components/ui/section-card";
import { ListWait } from "@/components/ui/waiting/list-wait";
import type { CrumbItem } from "@/lib/crumbs";
import { cx } from "@/lib/cx";
import {
  FAIL_TEXT,
  NO_RESULT,
  NUMBERS_DRAWS,
  NUMBERS_LOSSES,
  NUMBERS_WINS,
  SEASONS_DECADES_LABEL,
  SEASONS_FAIL_TITLE,
  SEASONS_LIST_TITLE,
  SEASONS_TITLE,
  SEASONS_TITLES_LABEL,
  SEASONS_WAIT,
} from "@/lib/labels";
import type { SeasonsModel } from "@/lib/seasons/model";
import { SeasonCard } from "./season-card";
import styles from "./seasons-view.module.css";

const CRUMBS: CrumbItem[] = [
  { key: "maccabi", label: "מכבי תל אביב", href: null, plain: true },
  { key: "seasons", label: SEASONS_TITLE, href: null, plain: true },
];

function legendOf({ cups, draws, unknown }: SeasonsModel): LegendGroup[] {
  const results: LegendGroup = {
    key: "results",
    name: "משחקים",
    entries: [
      { key: "win", sign: <ResultSwatch kind="win" />, label: NUMBERS_WINS },
      ...(draws ? [{ key: "draw", sign: <ResultSwatch kind="draw" />, label: NUMBERS_DRAWS }] : []),
      { key: "loss", sign: <ResultSwatch kind="loss" />, label: NUMBERS_LOSSES },
      ...(unknown
        ? [{ key: "unknown", sign: <ResultSwatch kind="unknown" />, label: NO_RESULT }]
        : []),
    ],
  };
  return cups.length > 0 ? [cupLegend(cups), results] : [results];
}

/** The seasons portal under the header (T09): the banner, the three branches, the titles, the
 * decades and the seasons they leave as an album. All three are links, so Back, sharing and a page
 * without scripts work. */
export function SeasonsView({ model }: { model: SeasonsModel }) {
  return (
    <>
      {/* The key: another branch starts the banner again, at its own slide. */}
      <TeamBanner key={model.sport} slides={model.slides} crumbs={CRUMBS} label="באנר העונות" />
      <PageColumn className={styles.page}>
        <CupDefs kinds={model.drawings} />
        <BranchHead title={SEASONS_TITLE} sport={model.sport} hrefs={model.branchHrefs} />
        <SectionCard
          id="all-seasons"
          title={SEASONS_LIST_TITLE}
          legend={legendOf(model)}
          action={<span className={styles.count}>{model.count}</span>}
        >
          {model.titles.length > 0 && (
            <nav aria-label={SEASONS_TITLES_LABEL} className={styles.row}>
              {model.titles.map(({ key, label, cup, count, href, current }) => (
                <SiteLink
                  key={key}
                  href={href}
                  scroll={false}
                  aria-current={current ? "page" : undefined}
                  className={cx(pill(current ? "navy" : "white"), styles.title)}
                >
                  {cup !== null && <Cup kind={cup} />}
                  {label} <b>{count}</b>
                </SiteLink>
              ))}
            </nav>
          )}
          <nav aria-label={SEASONS_DECADES_LABEL} className={styles.row}>
            {model.decades.map(({ key, label, text, href, current }) => (
              <SiteLink
                key={key}
                href={href}
                scroll={false}
                aria-current={current ? "page" : undefined}
                className={styles.decade}
              >
                <b>{label}</b> <small>{text}</small>
              </SiteLink>
            ))}
          </nav>
          <p className="sr-only" role="status">
            {model.found}
          </p>
          <div className={styles.list}>
            <ListWait text={SEASONS_WAIT} failure={{ title: SEASONS_FAIL_TITLE, text: FAIL_TEXT }}>
              <ul className={styles.album}>
                {model.cards.map((card) => (
                  <SeasonCard key={card.key} card={card} />
                ))}
              </ul>
            </ListWait>
          </div>
        </SectionCard>
      </PageColumn>
    </>
  );
}
