import type { ReactNode } from "react";
import { CheckIcon } from "@/components/shell/icons";
import { BRANCH_ICON } from "@/components/ui/branch-icons";
import { SiteLink } from "@/components/ui/links/site-link";
import { PageColumn } from "@/components/ui/page-column";
import { PageSections } from "@/components/ui/page-sections";
import { pill } from "@/components/ui/pill";
import { SectionCard } from "@/components/ui/section-card";
import { cx } from "@/lib/cx";
import { BOARD_LEAD, BOARD_TITLE, type BoardModel, type BoardRow } from "@/lib/home/board";
import { BoardKindIcon } from "./board-icons";
import styles from "./board-view.module.css";

/** A list of kinds of page: chips under each name, and columns with a head where there is room. */
function Board({
  kind,
  way,
  first,
  children,
}: {
  kind: string;
  way: string;
  first?: BoardRow;
  children: ReactNode;
}) {
  return (
    <div className={styles.board}>
      <div className={cx(styles.line, styles.heads)} aria-hidden="true">
        <span>{kind}</span>
        <span>{way}</span>
        {first?.marks.map(({ feature, label }) => (
          <span key={feature}>{label}</span>
        ))}
      </div>
      <ul className={styles.rows}>{children}</ul>
    </div>
  );
}

function Row({
  row,
  count = null,
  children,
}: {
  row: BoardRow;
  count?: string | null;
  children: ReactNode;
}) {
  return (
    <li className={cx(styles.line, styles.row)} data-kind={row.kind}>
      <div className={styles.kind}>
        <BoardKindIcon icon={row.icon} />
        <div className={styles.words}>
          <h3 className={styles.name}>{row.label}</h3>
          {count !== null && <span className={styles.count}>{count}</span>}
        </div>
      </div>
      <div className={styles.way}>{children}</div>
      <ul className={styles.marks} aria-label={`מה יש: ${row.label}`}>
        {row.marks.map(({ feature, label, has }) => (
          <li key={feature} className={cx(styles.mark, has ? styles.has : styles.lacks)}>
            {has ? <CheckIcon size={14} /> : <span>אין</span>}
            <span className={styles.feature}>{label}</span>
          </li>
        ))}
      </ul>
    </li>
  );
}

/** The progress board (T158): the owner's way into every kind of page that is built. */
export function BoardView({ model }: { model: BoardModel }) {
  return (
    <PageColumn clearDisc>
      <h1 className={styles.title}>{BOARD_TITLE}</h1>
      <p className={styles.lead}>{BOARD_LEAD}</p>
      <PageSections>
        <SectionCard id="board-pages" title="עמודים" card="flush">
          <Board kind="סוג העמוד" way="עמוד אקראי" first={model.pages[0]}>
            {model.pages.map((row) => (
              <Row key={row.kind} row={row} count={row.count}>
                {row.balls.map(({ sport, label, name, href }) => {
                  const Ball = BRANCH_ICON[sport];
                  const className = cx(pill("tint"), styles.ball);
                  const content = (
                    <>
                      <Ball size={22} />
                      <span className={styles.branch}>{label}</span>
                    </>
                  );
                  // A plain link: the router would keep the page that one press gave.
                  return row.random ? (
                    <a key={sport} href={href} aria-label={name} className={className}>
                      {content}
                    </a>
                  ) : (
                    <SiteLink key={sport} href={href} aria-label={name} className={className}>
                      {content}
                    </SiteLink>
                  );
                })}
              </Row>
            ))}
          </Board>
        </SectionCard>
        <SectionCard id="board-portals" title="פורטלים" card="flush">
          <Board kind="הפורטל" way="כניסה" first={model.portals[0]}>
            {model.portals.map((row) => (
              <Row key={row.kind} row={row}>
                <SiteLink
                  href={row.href}
                  aria-label={`לפורטל ה${row.label}`}
                  className={pill("accent")}
                >
                  לפורטל
                </SiteLink>
              </Row>
            ))}
          </Board>
        </SectionCard>
      </PageSections>
    </PageColumn>
  );
}
