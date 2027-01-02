// Aliases of the generated contract types. Never write a response shape by hand.
import type { components } from "./schema.gen";

export type Sport = components["schemas"]["Sport"];
export type GameDetail = components["schemas"]["GameDetail"];
export type GameLink = components["schemas"]["GameLink"];
export type Score = components["schemas"]["Score"];
export type HomeAwayName = NonNullable<GameDetail["home_away"]>;
export type ResultName = NonNullable<GameDetail["result"]>;
export type AwardedName = NonNullable<GameDetail["awarded"]>;
export type PenaltiesName = NonNullable<GameDetail["penalties"]>;

// Season page and seasons list.
export type SeasonGames = components["schemas"]["SeasonGames"];
export type Article = components["schemas"]["Article"];
export type SeasonSummary = components["schemas"]["SeasonSummary"];
export type SeasonRef = components["schemas"]["SeasonRef"];
export type SeasonRecord = components["schemas"]["Record"];
export type GameSummary = components["schemas"]["GameSummary"];
export type CompetitionRef = components["schemas"]["CompetitionRef"];
export type Achievement = components["schemas"]["Achievement"];
export type TitleName = NonNullable<Achievement["title"]>;

// The collectible counts of the season and opponent pages (T57).
export type Collectibles = components["schemas"]["Collectibles"];

// The opponent page (T19): one club, its record by view, competition and place, its games.
export type OpponentPage = components["schemas"]["OpponentPage"];
export type OpponentView = components["schemas"]["OpponentView"];
export type CompetitionRecord = components["schemas"]["CompetitionRecord"];
export type PlaceRecord = components["schemas"]["PlaceRecord"];

// A list of games (T116): the rows a page sends at first and the whole answer.
export type ListedGame = components["schemas"]["ListedGame"];
export type GameList = components["schemas"]["GameList"];

// The opponents portal (T58): one row a club.
export type OpponentList = components["schemas"]["OpponentList"];
export type OpponentRow = components["schemas"]["OpponentRow"];
export type VenueList = components["schemas"]["VenueList"];
export type RecordView = components["schemas"]["RecordView"];
export type VenuePage = components["schemas"]["VenuePage"];
export type CareerSummary = components["schemas"]["CareerSummary"];
export type CoachPage = components["schemas"]["CoachPage"];
export type CoachTotals = components["schemas"]["CoachTotals"];
export type TeamSum = components["schemas"]["TeamSum"];
export type VenueRow = components["schemas"]["VenueRow"];
// The competitions list and a competition's page (T134).
export type CompetitionList = components["schemas"]["CompetitionList"];
export type CompetitionRow = components["schemas"]["CompetitionRow"];
export type CompetitionPage = components["schemas"]["CompetitionPage"];
export type CompetitionSeason = components["schemas"]["CompetitionSeason"];
/** What the rows of every portal with a filter panel have. */
export type GamesRow = OpponentRow;

// The library (T194): the list of both branches and one item's page.
export type LibraryList = components["schemas"]["LibraryList"];
export type LibraryRow = components["schemas"]["LibraryRow"];
export type LibraryPage = components["schemas"]["LibraryPage"];
export type LibraryShelf = LibraryRow["shelf"];
export type LibraryBlock = components["schemas"]["LibraryBlock"];

// The game boxscore (T15): lineups, football events, period scores.
export type Boxscore = components["schemas"]["Boxscore"];
export type BoxscoreSide = components["schemas"]["Side"];
export type PlayerLine = components["schemas"]["PlayerLine"];
export type FootballEvent = components["schemas"]["FootballEvent"];
export type TeamSide = FootballEvent["side"];
export type BoxscorePeriod = components["schemas"]["Period"];

// The season squad (T30): coaches, staff and players of the season page.
export type Squad = components["schemas"]["Squad"];
export type SquadCoach = components["schemas"]["SquadCoach"];
export type SquadStaff = components["schemas"]["SquadStaff"];
export type SquadPlayer = components["schemas"]["SquadPlayer"];
export type PositionName = NonNullable<SquadPlayer["position"]>;

// The player page (T29): one career, official games only.
export type PlayerPage = components["schemas"]["PlayerPage"];
export type PersonRef = components["schemas"]["PersonRef"];
export type CareerTotals = components["schemas"]["CareerTotals"];
export type FootballTotals = components["schemas"]["FootballTotals"];
export type BasketballTotals = components["schemas"]["BasketballTotals"];
export type VolleyballTotals = components["schemas"]["VolleyballTotals"];
export type PlayerPeriod = components["schemas"]["PlayerPeriod"];
export type PlayerSeason = components["schemas"]["PlayerSeason"];
export type CompetitionTotals = components["schemas"]["CompetitionTotals"];
export type KindTotals = components["schemas"]["KindTotals"];
export type TitleGroup = components["schemas"]["TitleGroup"];
export type OpponentTotals = components["schemas"]["OpponentTotals"];
export type FootName = NonNullable<PlayerPage["foot"]>;

// The song page (T49): words, chords, videos and the facts of one song.
export type SongPage = components["schemas"]["SongPage"];
export type SongKindName = SongPage["kind"];
export type SongRef = components["schemas"]["SongRef"];
export type SongSeason = components["schemas"]["SongSeason"];
export type SongVideo = components["schemas"]["SongVideo"];
export type SongExtra = components["schemas"]["SongExtra"];
export type SongLineNote = components["schemas"]["SongLineNote"];
export type LyricLine = components["schemas"]["LyricLine"];
export type LyricRun = components["schemas"]["LyricRun"];
export type TextRun = components["schemas"]["TextRun"];
export type PageLink = components["schemas"]["PageLink"];

// The list of pages (T18).
export type PageList = components["schemas"]["PageList"];

// The songs portal (T50): one light row per song, filtered by the web server.
export type SongRow = components["schemas"]["SongRow"];
export type SongList = components["schemas"]["SongList"];
export type TicketList = components["schemas"]["TicketList"];
export type TicketItem = components["schemas"]["TicketItem"];
export type TicketGame = components["schemas"]["TicketGame"];
export type TicketClub = components["schemas"]["TicketClub"];
export type TicketGroupName = NonNullable<TicketGame["group"]>;
export type Leaders = components["schemas"]["Leaders"];
export type LeaderKindName = components["schemas"]["LeaderKind"]["kind"];
export type LeaderStatName = components["schemas"]["LeaderList"]["stat"];
export type LeaderFull = components["schemas"]["LeaderFull"];

// The season's numbers (T79): per kind of competition, one shape for every sport.
export type SeasonNumbers = components["schemas"]["SeasonNumbers"];
export type NumbersKind = components["schemas"]["NumbersKind"];
export type SeasonNumber = components["schemas"]["SeasonNumber"];

// The season's tables (T78, T96): whole, with the window of rows shown closed.
export type SeasonTable = components["schemas"]["SeasonTable"];
export type TableRow = components["schemas"]["TableRow"];
export type TableGroup = components["schemas"]["TableGroup"];
export type TableColumnName = SeasonTable["columns"][number];
export type TableGroupKind = TableGroup["kind"];

// The titles pages (T75): the portal and the cabinet of every branch, one answer.
export type TitlesPage = components["schemas"]["TitlesPage"];
export type SportTitles = components["schemas"]["SportTitles"];
export type TitleShelf = components["schemas"]["TitleShelf"];
export type TitleWin = components["schemas"]["TitleWin"];
export type LatestTitle = components["schemas"]["LatestTitle"];
export type CupName = TitleShelf["cup"];

// The players portal (T44): one sport's players, current squad and all-time leaders.
export type PlayerList = components["schemas"]["PlayerList"];
export type PlayerRow = components["schemas"]["PlayerRow"];
export type PlayerSpell = components["schemas"]["PlayerSpell"];
export type OriginName = NonNullable<PlayerRow["origin"]>;
export type OnSiteName = PlayerRow["on_site"][number];
export type CurrentSquad = components["schemas"]["CurrentSquad"];
export type SquadMember = components["schemas"]["SquadMember"];
export type PlayerLeaders = components["schemas"]["PlayerLeaders"];
export type PlayerLeadersFull = components["schemas"]["PlayerLeadersFull"];

// The most titled players of a sport (T93): the first seven, or everyone.
export type PlayerTitles = components["schemas"]["PlayerTitles"];

// The game search (T13): the answer and a long filter's whole list.
export type GameSearch = components["schemas"]["GameSearch"];
export type GameChoices = components["schemas"]["GameChoices"];
export type NamedChoice = components["schemas"]["NamedChoice"];
export type ShortChoices = components["schemas"]["ShortChoices"];
