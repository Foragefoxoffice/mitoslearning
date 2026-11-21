import React, { useEffect, useState } from "react";
import { View, Text, TouchableOpacity, ScrollView, Modal, ActivityIndicator, StyleSheet } from "react-native";
import Icon from "react-native-vector-icons/Ionicons";
import HighlightedMathText from "./HighlightedMathText";

// UI labels per explanation language — the API's `language` field says
// which language the content actually came back in (Hindi requests fall
// back to English for keywords not translated yet), so labels always match
// the text under them.
const LABELS = {
  en: { simpleExplanation: "Simple", eli5: "ELI5", detailedExplanation: "Detailed", eli5Note: "ELI5 = Explain Like I'm 5", mnemonic: "Mnemonic", realLifeExample: "Real-life Example", notFound: "Explanation not available." },
  hi: { simpleExplanation: "सरल", eli5: "आसान भाषा", detailedExplanation: "विस्तार से", eli5Note: "बिल्कुल आसान शब्दों में", mnemonic: "याद रखने की ट्रिक", realLifeExample: "दैनिक जीवन में उदाहरण", notFound: "व्याख्या उपलब्ध नहीं है।" },
};
const labelsFor = (explanation) => LABELS[explanation?.language] || LABELS.en;

const LEVELS = ["simpleExplanation", "eli5", "detailedExplanation"];

// Generated explanations often contain real LaTeX math (e.g. "$V = W/q$")
// — rendering them as plain <Text> would show that raw syntax to the
// student instead of a formatted equation. Built as one combined HTML
// string through the same MathJax WebView used for question/hint text
// (terms omitted — no highlighting inside an already-open explanation).
const buildExplanationHtml = (explanation, level) => {
  if (!explanation) return "";
  const labels = labelsFor(explanation);

  const parts = [];

  if (level === "eli5") {
    parts.push(
      `<p style="color:#94a3b8;font-size:11px;font-style:italic;margin:0 0 8px;">${labels.eli5Note}</p>`
    );
  }

  parts.push(
    `<div style="background:#f3eaff;border-radius:10px;padding:10px 12px;margin-bottom:14px;">` +
      `<p style="font-style:italic;font-weight:700;color:#35095E;margin:0;font-size:14px;line-height:21px;">${explanation.meaning || ""}</p>` +
      `</div>`,
    `<p style="color:#334155;margin:0 0 14px;font-size:14px;line-height:21px;">${explanation[level] || ""}</p>`
  );

  if (explanation.mnemonic) {
    parts.push(
      `<div style="background:#f8fafc;border-radius:10px;padding:10px;margin-bottom:10px;">` +
        `<p style="color:#693f86;font-weight:700;font-size:12px;margin:0 0 4px;">🧠 ${labels.mnemonic}</p>` +
        `<p style="color:#334155;font-size:13px;line-height:19px;margin:0;">${explanation.mnemonic}</p>` +
        `</div>`
    );
  }

  if (explanation.realLifeExample) {
    parts.push(
      `<div style="background:#f8fafc;border-radius:10px;padding:10px;">` +
        `<p style="color:#693f86;font-weight:700;font-size:12px;margin:0 0 4px;">🌍 ${labels.realLifeExample}</p>` +
        `<p style="color:#334155;font-size:13px;line-height:19px;margin:0;">${explanation.realLifeExample}</p>` +
        `</div>`
    );
  }

  return parts.join("");
};

const TermExplanationModal = ({ visible, term, explanation, loading, onClose }) => {
  const [level, setLevel] = useState("simpleExplanation");

  useEffect(() => {
    if (visible) setLevel("simpleExplanation");
  }, [visible, term]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalBox}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{term}</Text>
            <TouchableOpacity onPress={onClose}>
              <Icon name="close" size={22} color="#693f86" />
            </TouchableOpacity>
          </View>

          {loading ? (
            <ActivityIndicator color="#693f86" style={{ marginVertical: 30 }} />
          ) : !explanation ? (
            <Text style={styles.notFound}>{LABELS.en.notFound}</Text>
          ) : (
            <ScrollView style={{ maxHeight: 420 }}>
              <View style={styles.levelRow}>
                {LEVELS.map((key) => (
                  <TouchableOpacity
                    key={key}
                    onPress={() => setLevel(key)}
                    style={[styles.levelBtn, level === key && styles.levelBtnActive]}
                  >
                    <Text style={[styles.levelBtnText, level === key && styles.levelBtnTextActive]}>
                      {labelsFor(explanation)[key]}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <HighlightedMathText html={buildExplanationHtml(explanation, level)} />
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "center", alignItems: "center", padding: 20 },
  modalBox: { backgroundColor: "#fff", borderRadius: 12, padding: 16, width: "100%", maxWidth: 420 },
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  modalTitle: { fontSize: 20, fontFamily: "Poppins-Bold", color: "#693f86", textTransform: "capitalize" },
  notFound: { textAlign: "center", color: "#64748b", marginVertical: 30 },
  levelRow: { flexDirection: "row", marginBottom: 10 },
  levelBtn: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 16, backgroundColor: "#f1f5f9", marginRight: 8 },
  levelBtnActive: { backgroundColor: "#693f86" },
  levelBtnText: { fontSize: 12, color: "#475569", fontFamily: "Poppins-Bold" },
  levelBtnTextActive: { color: "#fff" },
});

export default TermExplanationModal;
