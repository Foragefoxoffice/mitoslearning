import React from "react";
import PracticeSubjects from "../../components/Practice/PracticeSubjects";
import PracticeChapters from "../../components/Practice/PracticeChapters";
import { usePractice } from "../../contexts/PracticeContext";

export default function PracticeStack() {
  const { practiceData, updatePracticeData } = usePractice();

  if (practiceData?.subjectId) {
    return (
      <PracticeChapters
        onBack={() => updatePracticeData({ subjectId: null })}
      />
    );
  }

  return <PracticeSubjects />;
}
