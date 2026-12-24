import {
  useMemo,
  useRef,
  ComponentRef,
  useState,
  useEffect,
  type ReactNode,
} from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  StyleSheet,
  Modal,
  FlatList,
  TextInput,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "../../constants/theme";
import { Button, Notice, Panel, styles as account } from "../account/AccountUI";
import {
  EMPTY_FILTERS,
  filterQuestions,
  shuffle,
  LETTERS,
  type Filters,
  type Pack,
  type Question,
  type Letter,
  type ValidCache,
} from "../../lib/english-pilot/contract";
import type { Attempt, Study } from "../../lib/english-pilot/platform-types";
import EnglishText from "./EnglishText";

type Pick = { id: string; label: string; detail?: string };
type FilterKey = "year" | "branch" | "topic" | "subtopic";
function Picker({
  title,
  items,
  choose,
  close,
  selected,
}: {
  title: string;
  items: Pick[];
  choose: (id: string) => void;
  close: () => void;
  selected: string | null;
}) {
  const [query, setQuery] = useState("");
  const visible = items.filter((x) =>
    (x.label + " " + (x.detail ?? ""))
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  return (
    <Modal visible animationType="slide" onRequestClose={close}>
      <View style={s.modal}>
        <View style={s.modalHeader}>
          <Text style={s.heading}>{title}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close filter"
            onPress={close}
            style={s.iconButton}
          >
            <Ionicons name="close" size={24} color={COLORS.text} />
          </Pressable>
        </View>
        <TextInput
          style={s.search}
          placeholder={"Search " + title.toLowerCase()}
          placeholderTextColor={COLORS.muted}
          value={query}
          onChangeText={setQuery}
          accessibilityLabel={"Search " + title}
        />
        <FlatList
          data={visible}
          keyExtractor={(x) => x.id}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <Text style={account.muted}>No matching choices.</Text>
          }
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: item.id === (selected ?? "") }}
              style={s.pickRow}
              onPress={() => choose(item.id)}
            >
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={s.pickText}>{item.label}</Text>
                {item.detail ? (
                  <Text style={account.muted}>{item.detail}</Text>
                ) : null}
              </View>
              {item.id === (selected ?? "") ? (
                <Ionicons name="checkmark" size={22} color={COLORS.primary} />
              ) : null}
            </Pressable>
          )}
        />
      </View>
    </Modal>
  );
}
type Props = {
  cache: ValidCache;
  study: Study;
  offline: boolean;
  busy: boolean;
  sync: () => void;
  saveBookmark: (id: string, value: boolean) => Promise<void>;
  saveAnswer: (attempt: Attempt) => Promise<void>;
  storageWarning: string;
};
export default function PilotStudy({
  cache,
  study,
  offline,
  busy,
  sync,
  saveBookmark,
  saveAnswer,
  storageWarning,
}: Props) {
  const pack = cache.pack;
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [picker, setPicker] = useState<FilterKey | null>(null);
  const [run, setRun] = useState<Question[] | null>(null);
  const saved = new Set(study.savedIds);
  const filtered = useMemo(
    () => filterQuestions(pack, filters, new Set(study.savedIds)),
    [pack, filters, study.savedIds],
  );
  const attempted = study.attempts.filter((a) =>
    pack.questions.some(
      (q) => q.id === a.questionId && q.revisionId === a.revisionId,
    ),
  );
  const branchMap = new Map(pack.branches.map((b) => [b.id, b.label]));
  const topicMap = new Map(pack.topics.map((t) => [t.id, t]));
  const subMap = new Map(pack.subtopics.map((t) => [t.id, t.label]));
  const years = [...new Set(pack.questions.map((q) => q.exam.year))].sort(
    (a, b) => b - a,
  );
  const byLabel = <T extends { label: string }>(a: T, b: T) =>
    a.label.localeCompare(b.label);
  const branches = pack.branches.slice().sort(byLabel);
  const topics = pack.topics
    .filter((t) => !filters.branch || t.branchId === filters.branch)
    .sort(byLabel);
  const children = pack.subtopics
    .filter(
      (t) =>
        (!filters.topic || t.topicId === filters.topic) &&
        (!filters.branch ||
          topicMap.get(t.topicId)?.branchId === filters.branch),
    )
    .sort(byLabel);
  const choices: Record<FilterKey, Pick[]> = {
    year: [
      { id: "", label: "All years" },
      ...years.map((y) => ({ id: String(y), label: String(y) })),
    ],
    branch: [{ id: "", label: "All branches" }, ...branches],
    topic: [
      { id: "", label: "All topics" },
      ...topics.map((t) => ({
        id: t.id,
        label: t.label,
        detail: t.branchId ? branchMap.get(t.branchId) : undefined,
      })),
    ],
    subtopic: [
      { id: "", label: "All subtopics" },
      ...children.map((t) => ({
        id: t.id,
        label: t.label,
        detail: topicMap.get(t.topicId)?.label,
      })),
    ],
  };
  const labels: Record<FilterKey, string> = {
    year: "Exam year",
    branch: "Branch",
    topic: "Topic",
    subtopic: "Subtopic",
  };
  const values: Record<FilterKey, string> = {
    year: filters.year ? String(filters.year) : "All years",
    branch: filters.branch
      ? (branchMap.get(filters.branch) ?? "All branches")
      : "All branches",
    topic: filters.topic
      ? (topicMap.get(filters.topic)?.label ?? "All topics")
      : "All topics",
    subtopic: filters.subtopic
      ? (subMap.get(filters.subtopic) ?? "All subtopics")
      : "All subtopics",
  };
  function choose(key: FilterKey, value: string) {
    setFilters((f) => {
      if (key === "year") return { ...f, year: value ? Number(value) : null };
      if (key === "branch")
        return { ...f, branch: value || null, topic: null, subtopic: null };
      if (key === "topic")
        return { ...f, topic: value || null, subtopic: null };
      if (!value) return { ...f, subtopic: null };
      const t = pack.subtopics.find((x) => x.id === value)!;
      return { ...f, topic: t.topicId, subtopic: value };
    });
    setPicker(null);
  }
  function start(random: boolean) {
    if (!filtered.length) return;
    setRun(
      random
        ? shuffle(filtered)
        : filtered
            .slice()
            .sort(
              (a, b) => b.exam.year - a.exam.year || a.id.localeCompare(b.id),
            ),
    );
  }
  const syncBar = (
    <View style={s.syncRow}>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={s.syncText}>
          {offline ? "Offline · saved on this device" : "Content up to date"}
        </Text>
        <Text style={s.syncCaption}>
          Version {cache.response.version} · {cache.response.questionCount}{" "}
          questions
        </Text>
      </View>
      <Pressable
        style={s.iconButton}
        accessibilityRole="button"
        accessibilityLabel="Check for updates"
        accessibilityState={{ disabled: busy, busy }}
        disabled={busy}
        onPress={sync}
      >
        <Ionicons
          name="refresh"
          size={22}
          color={busy ? COLORS.muted : COLORS.primary}
        />
      </Pressable>
    </View>
  );
  if (run)
    return (
      <Practice
        questions={run}
        saved={saved}
        onExit={() => setRun(null)}
        saveBookmark={saveBookmark}
        saveAnswer={saveAnswer}
        syncBar={syncBar}
        storageWarning={storageWarning}
      />
    );
  return (
    <ScrollView style={s.page} contentContainerStyle={s.content}>
      <View style={s.hero}>
        <View style={s.heroTop}>
          <Ionicons name="book-outline" size={26} color="#FFFFFF" />
          <Text style={s.heroTag}>Private English pilot</Text>
        </View>
        <Text accessibilityRole="header" style={s.heroTitle}>
          Use of English
        </Text>
        <Text style={s.heroSub}>JAMB UTME · Past questions</Text>
        <View style={s.heroStats}>
          <View style={{ flex: 1 }}>
            <Text style={s.heroNum}>{pack.questions.length}</Text>
            <Text style={s.heroSub}>Questions downloaded</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.heroNum}>{cache.response.verified}</Text>
            <Text style={s.heroSub}>Tutor verified</Text>
          </View>
        </View>
      </View>
      {syncBar}
      {storageWarning ? <Notice text={storageWarning} error /> : null}
      {cache.response.provisional > 0 ? (
        <Notice
          text={
            cache.response.provisional +
            " AI-assisted provisional questions are available for practice, not tutor verified."
          }
        />
      ) : null}
      <Panel>
        <Text style={account.sectionTitle}>Your practice</Text>
        <View style={s.stats}>
          {[
            [String(attempted.length), "Answered"],
            [String(attempted.filter((a) => a.correct).length), "Correct"],
            [
              String(pack.questions.filter((q) => saved.has(q.id)).length),
              "Bookmarked",
            ],
          ].map(([value, label]) => (
            <View style={s.stat} key={label}>
              <Text style={s.statNum}>{value}</Text>
              <Text style={s.statLabel}>{label}</Text>
            </View>
          ))}
        </View>
        <Text style={account.muted}>
          Latest answer per current question revision · this device only
        </Text>
      </Panel>
      <Panel>
        <View style={s.between}>
          <Text style={account.sectionTitle}>Find questions</Text>
          <Pressable
            onPress={() => setFilters({ ...EMPTY_FILTERS })}
            accessibilityRole="button"
          >
            <Text style={s.link}>Clear filters</Text>
          </Pressable>
        </View>
        <Text style={account.muted}>
          Choose any topic directly, or narrow by year, branch and subtopic.
        </Text>
        {(["year", "topic", "subtopic", "branch"] as FilterKey[]).map((key) => (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityLabel={labels[key] + ": " + values[key]}
            onPress={() => setPicker(key)}
            style={s.filter}
          >
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={s.filterLabel}>{labels[key]}</Text>
              <Text style={s.filterValue}>{values[key]}</Text>
            </View>
            <Ionicons name="chevron-down" size={19} color={COLORS.muted} />
          </Pressable>
        ))}
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: filters.savedOnly }}
          onPress={() => setFilters((f) => ({ ...f, savedOnly: !f.savedOnly }))}
          style={s.checkRow}
        >
          <Ionicons
            name={filters.savedOnly ? "checkbox" : "square-outline"}
            size={23}
            color={COLORS.primary}
          />
          <Text style={s.pickText}>Bookmarked questions only</Text>
        </Pressable>
        {cache.response.provisional > 0 ? (
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: filters.verifiedOnly }}
            onPress={() =>
              setFilters((f) => ({ ...f, verifiedOnly: !f.verifiedOnly }))
            }
            style={s.checkRow}
          >
            <Ionicons
              name={filters.verifiedOnly ? "checkbox" : "square-outline"}
              size={23}
              color={COLORS.primary}
            />
            <Text style={s.pickText}>Tutor-verified questions only</Text>
          </Pressable>
        ) : null}
        <View style={s.match}>
          <Text style={s.matchNum}>{filtered.length}</Text>
          <Text style={s.filterValue}>
            {filtered.length === 1 ? "question matches" : "questions match"}
          </Text>
        </View>
        <Button
          title="Start practice"
          onPress={() => start(false)}
          disabled={!filtered.length}
        />
        <Button
          title="Random practice"
          secondary
          onPress={() => start(true)}
          disabled={!filtered.length}
        />
      </Panel>
      <Text style={account.muted}>
        Other subjects, shared passages and image-based packs will be connected
        after this offline pilot.
      </Text>
      {picker ? (
        <Picker
          key={picker}
          title={labels[picker]}
          items={choices[picker]}
          selected={filters[picker] === null ? null : String(filters[picker])}
          close={() => setPicker(null)}
          choose={(value) => choose(picker, value)}
        />
      ) : null}
    </ScrollView>
  );
}

function Practice({
  questions,
  saved,
  onExit,
  saveBookmark,
  saveAnswer,
  syncBar,
  storageWarning,
}: {
  questions: Question[];
  saved: Set<string>;
  onExit: () => void;
  saveBookmark: Props["saveBookmark"];
  saveAnswer: Props["saveAnswer"];
  syncBar: ReactNode;
  storageWarning: string;
}) {
  const [index, setIndex] = useState(0);
  const [choices, setChoices] = useState<Record<string, Letter>>({});
  const [checked, setChecked] = useState<Record<string, Letter>>({});
  const checkRef = useRef<Record<string, Letter>>({});
  const [busyBookmark, setBusyBookmark] = useState(false);
  const [done, setDone] = useState(false);
  // const scroll=useRef<ScrollView>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const q = questions[index],
    chosen = choices[q.id],
    answer = checked[q.id];
  const correctCount = questions.filter(
    (v) => checked[v.id] === v.answer,
  ).length;
  const count = Object.keys(checked).length;
  function navigate(i: number) {
    setIndex(i);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [index, done]);
  async function bookmark() {
    if (busyBookmark) return;
    setBusyBookmark(true);
    try {
      await saveBookmark(q.id, !saved.has(q.id));
    } finally {
      setBusyBookmark(false);
    }
  }
  function confirm() {
    if (!chosen || checkRef.current[q.id]) return;
    checkRef.current = { ...checkRef.current, [q.id]: chosen };
    setChecked(checkRef.current);
    void saveAnswer({
      questionId: q.id,
      revisionId: q.revisionId,
      selected: chosen,
      correct: chosen === q.answer,
    });
  }
  return (
    <ScrollView ref={scroll} style={s.page} contentContainerStyle={s.content}>
      <Pressable style={s.back} accessibilityRole="button" onPress={onExit}>
        <Ionicons name="arrow-back" size={20} color={COLORS.primary} />
        <Text style={s.link}>Question filters</Text>
      </Pressable>
      {syncBar}
      {storageWarning ? <Notice text={storageWarning} error /> : null}
      {done ? (
        <Panel>
          <Text accessibilityRole="header" style={s.heading}>
            Practice summary
          </Text>
          <View style={s.stats}>
            <View style={s.stat}>
              <Text style={s.statNum}>
                {count}/{questions.length}
              </Text>
              <Text style={s.statLabel}>Answered</Text>
            </View>
            <View style={s.stat}>
              <Text style={s.statNum}>{correctCount}</Text>
              <Text style={s.statLabel}>Correct</Text>
            </View>
          </View>
          <Text style={account.muted}>
            Practice results only. Unanswered questions are not counted as
            attempted.
          </Text>
          <Button
            title="Review questions"
            secondary
            onPress={() => {
              setDone(false);
              navigate(0);
            }}
          />
          <Button title="Choose more questions" onPress={onExit} />
        </Panel>
      ) : (
        <>
          <View style={s.between}>
            <Text style={s.sectionLabel}>
              Question {index + 1} of {questions.length}
            </Text>
            <Text style={account.muted}>{count} answered</Text>
          </View>
          <View style={s.progress}>
            <View
              style={[
                s.progressFill,
                { width: `${((index + 1) / questions.length) * 100}%` },
              ]}
            />
          </View>
          <Panel>
            <View style={s.between}>
              <View
                style={[s.badge, q.quality === "provisional" && s.provisional]}
              >
                <Ionicons
                  name={
                    q.quality === "verified"
                      ? "shield-checkmark-outline"
                      : "information-circle-outline"
                  }
                  size={15}
                  color={q.quality === "verified" ? COLORS.success : "#92400E"}
                />
                <Text
                  style={[
                    s.badgeLabel,
                    q.quality === "provisional" && { color: "#92400E" },
                  ]}
                >
                  {q.quality === "verified" ? "Tutor verified" : "Provisional"}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  saved.has(q.id) ? "Remove bookmark" : "Bookmark question"
                }
                disabled={busyBookmark}
                onPress={() => void bookmark()}
                style={s.iconButton}
              >
                <Ionicons
                  name={saved.has(q.id) ? "bookmark" : "bookmark-outline"}
                  color={COLORS.primary}
                  size={23}
                />
              </Pressable>
            </View>
            <Text style={account.muted}>UTME {q.exam.year}</Text>
            {q.instructions?.trim() ? (
              <EnglishText value={q.instructions} style={s.instructions} />
            ) : null}
            <EnglishText value={q.stem} style={s.stem} selectable />
            {LETTERS.map((letter) => {
              const isCorrect = Boolean(answer) && letter === q.answer,
                wrong =
                  Boolean(answer) && answer === letter && letter !== q.answer,
                selected = chosen === letter;
              return (
                <Pressable
                  key={letter}
                  accessibilityRole="radio"
                  accessibilityState={{
                    checked: selected,
                    disabled: Boolean(answer),
                  }}
                  disabled={Boolean(answer)}
                  onPress={() =>
                    setChoices((old) => ({ ...old, [q.id]: letter }))
                  }
                  style={[
                    s.option,
                    selected && s.optionSelected,
                    isCorrect && s.optionCorrect,
                    wrong && s.optionWrong,
                  ]}
                >
                  <View style={[s.letter, selected && s.letterSelected]}>
                    <Text style={[s.letterText, selected && { color: "#fff" }]}>
                      {letter.toUpperCase()}
                    </Text>
                  </View>
                  <EnglishText value={q.options[letter]} style={s.optionText} />
                  {isCorrect ? (
                    <Ionicons
                      name="checkmark-circle"
                      color={COLORS.success}
                      size={21}
                    />
                  ) : wrong ? (
                    <Ionicons
                      name="close-circle"
                      color={COLORS.danger}
                      size={21}
                    />
                  ) : null}
                </Pressable>
              );
            })}
            {!answer ? (
              <Button
                title="Check answer"
                onPress={confirm}
                disabled={!chosen}
              />
            ) : null}
            {answer ? (
              <View
                style={[
                  s.solution,
                  answer === q.answer ? s.correctSolution : s.wrongSolution,
                ]}
              >
                <Text
                  style={[
                    s.sectionLabel,
                    {
                      color:
                        answer === q.answer ? COLORS.success : COLORS.danger,
                    },
                  ]}
                >
                  {answer === q.answer
                    ? "Correct!"
                    : "Correct answer: " + q.answer.toUpperCase()}
                </Text>
                <Text style={s.sectionLabel}>Explanation</Text>
                <EnglishText
                  value={q.solution}
                  style={s.solutionText}
                  selectable
                />
                {q.quality === "provisional" ? (
                  <Text style={account.muted}>
                    AI-assisted explanation awaiting tutor verification.
                  </Text>
                ) : null}
              </View>
            ) : null}
          </Panel>
          <View style={s.nav}>
            <View style={{ flex: 1 }}>
              <Button
                title="Previous"
                secondary
                disabled={index === 0}
                onPress={() => navigate(index - 1)}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                title={
                  index === questions.length - 1
                    ? "Finish"
                    : answer
                      ? "Next"
                      : "Skip"
                }
                onPress={() =>
                  index === questions.length - 1
                    ? setDone(true)
                    : navigate(index + 1)
                }
              />
            </View>
          </View>
        </>
      )}
    </ScrollView>
  );
}
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.background },
  content: {
    padding: 16,
    paddingBottom: 36,
    gap: 14,
    width: "100%",
    maxWidth: 760,
    alignSelf: "center",
  },
  section: { gap: 12 },
  hero: {
    backgroundColor: COLORS.primary,
    borderRadius: 18,
    padding: 20,
    gap: 8,
  },
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  heroTag: { fontSize: 12, fontWeight: "600", color: "#DBEAFE" },
  heroTitle: { fontSize: 28, fontWeight: "800", color: "#fff" },
  heroSub: { fontSize: 13, color: "#DBEAFE", lineHeight: 19 },
  heroStats: {
    flexDirection: "row",
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: "#93C5FD",
    marginTop: 10,
    paddingTop: 14,
  },
  heroNum: { fontSize: 26, fontWeight: "800", color: "#fff" },
  syncRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  syncText: { fontSize: 13, fontWeight: "700", color: COLORS.text },
  syncCaption: { color: COLORS.muted, fontSize: 11 },
  iconButton: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: COLORS.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },
  stats: { flexDirection: "row", gap: 8 },
  stat: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingVertical: 14,
    paddingHorizontal: 6,
    borderRadius: 10,
    alignItems: "center",
    gap: 3,
  },
  statNum: { fontSize: 22, fontWeight: "800", color: COLORS.primary },
  statLabel: { fontSize: 11, color: COLORS.muted, textAlign: "center" },
  between: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  link: { fontSize: 14, fontWeight: "700", color: COLORS.primary },
  filter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 11,
    padding: 12,
    backgroundColor: COLORS.background,
  },
  filterLabel: { fontSize: 11, fontWeight: "600", color: COLORS.muted },
  filterValue: {
    fontSize: 15,
    color: COLORS.text,
    fontWeight: "600",
    flexShrink: 1,
  },
  checkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 4,
  },
  match: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.primaryLight,
    borderRadius: 10,
    padding: 12,
  },
  matchNum: { fontSize: 22, fontWeight: "800", color: COLORS.primary },
  modal: {
    flex: 1,
    backgroundColor: COLORS.background,
    padding: 16,
    paddingTop: 50,
    gap: 14,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  heading: { fontSize: 23, fontWeight: "800", color: COLORS.text },
  search: {
    backgroundColor: COLORS.card,
    borderColor: COLORS.border,
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    color: COLORS.text,
    fontSize: 16,
  },
  pickRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 14,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.card,
  },
  pickText: { fontSize: 15, color: COLORS.text, flexShrink: 1 },
  back: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 6,
  },
  sectionLabel: { fontSize: 14, fontWeight: "700", color: COLORS.text },
  progress: {
    height: 6,
    backgroundColor: COLORS.border,
    borderRadius: 4,
    overflow: "hidden",
  },
  progressFill: { height: 6, backgroundColor: COLORS.primary },
  badge: {
    backgroundColor: "#F0FDF4",
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  provisional: { backgroundColor: "#FEF3C7" },
  badgeLabel: { fontSize: 11, fontWeight: "700", color: COLORS.success },
  instructions: { fontSize: 14, lineHeight: 21, color: COLORS.muted },
  stem: { fontSize: 19, lineHeight: 29, fontWeight: "600", color: COLORS.text },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.background,
  },
  optionSelected: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryLight,
  },
  optionCorrect: { borderColor: COLORS.success, backgroundColor: "#F0FDF4" },
  optionWrong: { borderColor: COLORS.danger, backgroundColor: "#FEF2F2" },
  letter: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  letterSelected: { backgroundColor: COLORS.primary },
  letterText: { fontWeight: "700", color: COLORS.text },
  optionText: { flex: 1, fontSize: 16, lineHeight: 23, color: COLORS.text },
  solution: { gap: 8, borderRadius: 12, padding: 14, borderWidth: 1 },
  correctSolution: { backgroundColor: "#F0FDF4", borderColor: "#86EFAC" },
  wrongSolution: { backgroundColor: "#FFF7ED", borderColor: "#FED7AA" },
  solutionText: { fontSize: 15, lineHeight: 24, color: COLORS.text },
  nav: { flexDirection: "row", gap: 10 },
});
