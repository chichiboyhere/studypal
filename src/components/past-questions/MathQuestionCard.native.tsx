//src/components/past-questions/MathQuestionCard.native.tsx
import { useMemo, useEffect, useRef, useState } from "react";
import { Image, Pressable, Text, View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { COLORS } from "../../constants/theme";
import {
  LETTERS,
  type Question,
  type Letter,
  type ValidCache,
} from "../../lib/math-pilot/contract";
import { questionHtml } from "../../lib/math-pilot/document";
import { bundleBase64 } from "../../lib/math-pilot/mathjax.generated";
import EnglishText from "./EnglishText";
import { Notice } from "../account/AccountUI";
import { type ComponentType } from "react";
type Props = {
  q: Question;
  cache: ValidCache;
  selected?: Letter;
  checked?: Letter;
  choose: (letter: Letter) => void;
};
export default function MathQuestionCard({
  q,
  cache,
  selected,
  checked,
  choose,
}: Props) {
  const view = useRef<WebView<object>>(null);
  const [height, setHeight] = useState(360);
  const [failed, setFailed] = useState(false);
  const receivedHeight = useRef(false);
  const diagrams = useMemo(
    () =>
      q.assets.map((sha) => ({
        ...cache.pack.assetCatalog.find((a) => a.sha256 === sha)!,
        base64: cache.images[sha],
      })),
    [q, cache.response.sha256],
  );
  // One WebView per question. Selection updates in place; checking an answer
  // loads the solution in the same card. Parent keys by question and revision.
  const source = useMemo(
    () => ({
      html: questionHtml(q, diagrams, selected, checked, bundleBase64),
      baseUrl: "about:blank",
    }),
    [q, diagrams, checked],
  );
  useEffect(() => {
    receivedHeight.current = false;
    const timeout = setTimeout(() => {
      if (!receivedHeight.current) setFailed(true);
    }, 12000);
    return () => clearTimeout(timeout);
  }, [source]);
  useEffect(() => {
    if (selected)
      view.current?.injectJavaScript(
        "window.chooseOption&&window.chooseOption(" +
          JSON.stringify(selected) +
          ");true;",
      );
  }, [selected]);
  function message(e: WebViewMessageEvent) {
    if (e.nativeEvent.data.length > 200) return;
    try {
      const data = JSON.parse(e.nativeEvent.data);
      if (
        data.type === "height" &&
        Number.isFinite(data.height) &&
        data.height > 0
      ) {
        receivedHeight.current = true;
        setHeight(Math.min(12000, Math.max(120, Math.ceil(data.height))));
      } else if (
        data.type === "choose" &&
        !checked &&
        LETTERS.includes(data.letter)
      )
        choose(data.letter);
    } catch {
      /* Invalid messages never change study state. */
    }
  }
  if (failed)
    return (
      <View style={{ gap: 12 }}>
        <Notice
          text="Math notation renderer unavailable. Showing the original notation and verified diagrams instead."
          error
        />
        {q.instructions ? <EnglishText value={q.instructions} /> : null}
        <EnglishText
          value={q.stem}
          style={{ fontSize: 18, color: COLORS.text }}
          selectable
        />
        {diagrams.map((a) => (
          <Image
            key={a.sha256}
            accessibilityLabel="Question diagram"
            source={{ uri: "data:" + a.mime + ";base64," + a.base64 }}
            resizeMode="contain"
            style={{
              width: "100%",
              height: Math.min(360, Math.max(120, (300 * a.height) / a.width)),
            }}
          />
        ))}
        {LETTERS.map((l) => (
          <Pressable
            key={l}
            disabled={Boolean(checked)}
            accessibilityRole="radio"
            accessibilityState={{
              checked: l === selected,
              disabled: Boolean(checked),
            }}
            onPress={() => choose(l)}
            style={{
              padding: 12,
              borderRadius: 12,
              borderWidth: 1,
              borderColor:
                checked && l === q.answer
                  ? COLORS.success
                  : checked && l === checked
                    ? COLORS.danger
                    : l === selected
                      ? COLORS.primary
                      : COLORS.border,
              backgroundColor:
                l === selected ? COLORS.primaryLight : COLORS.background,
            }}
          >
            <EnglishText
              value={l.toUpperCase() + ". " + q.options[l]}
              style={{ color: COLORS.text, fontSize: 16 }}
            />
          </Pressable>
        ))}
        {checked ? (
          <View style={{ gap: 6 }}>
            <Text
              style={{
                fontWeight: "700",
                color: checked === q.answer ? COLORS.success : COLORS.danger,
              }}
            >
              {checked === q.answer
                ? "Correct!"
                : "Correct answer: " + q.answer.toUpperCase()}
            </Text>
            <Text style={{ fontWeight: "700" }}>Explanation</Text>
            <EnglishText value={q.solution} selectable />
            {q.quality === "provisional" ? (
              <Text>AI-assisted explanation awaiting tutor verification.</Text>
            ) : null}
          </View>
        ) : null}
      </View>
    );
  return (
    <View style={{ height, width: "100%" }}>
      <WebView<object>
        ref={view}
        source={source}
        style={{ backgroundColor: "transparent" }}
        originWhitelist={["*"]}
        onShouldStartLoadWithRequest={(r: { url: string }) =>
          r.url === "about:blank"
        }
        onMessage={message}
        javaScriptEnabled
        domStorageEnabled={false}
        allowFileAccess={false}
        allowFileAccessFromFileURLs={false}
        allowUniversalAccessFromFileURLs={false}
        mixedContentMode="never"
        setSupportMultipleWindows={false}
        javaScriptCanOpenWindowsAutomatically={false}
        scrollEnabled={height >= 12000}
        nestedScrollEnabled={height >= 12000}
        onError={() => setFailed(true)}
        onRenderProcessGone={() => setFailed(true)}
        onContentProcessDidTerminate={() => setFailed(true)}
        onLoadEnd={() => {
          if (selected)
            view.current?.injectJavaScript(
              "window.chooseOption&&window.chooseOption(" +
                JSON.stringify(selected) +
                ");true;",
            );
        }}
      />
    </View>
  );
}
