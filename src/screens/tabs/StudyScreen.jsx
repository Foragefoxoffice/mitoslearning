import React from "react";
import StudySubjectsScreen from "../../components/study/StudySubjectsScreen";
import StudyChaptersScreen from "../../components/study/StudyChaptersScreen";
import StudyTopicsScreen from "../../components/study/StudyTopicsScreen";
import { StudyProvider, useStudy } from "../../contexts/StudyContext";

function StudyContent() {
  const { studyData, updateStudyData } = useStudy();

  if (studyData?.chapterId) {
    return (
      <StudyTopicsScreen
        onBack={() => updateStudyData({ chapterId: null })}
      />
    );
  }

  if (studyData?.subjectId) {
    return (
      <StudyChaptersScreen
        onBack={() => updateStudyData({ subjectId: null })}
      />
    );
  }

  return <StudySubjectsScreen />;
}

export default function MeterialStack() {
  return (
    <StudyProvider>
      <StudyContent />
    </StudyProvider>
  );
}
