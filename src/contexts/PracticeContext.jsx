import React, { createContext, useState, useContext } from "react";

const PracticeContext = createContext();

export const PracticeProvider = ({ children }) => {
  const [practiceData, setPracticeData] = useState({
    topicIds: null,
    selectedQuestionTypes: [],
    subjectId: null,
    chapterId: null,
    from: null,
  });

  // Function to update practice data (Resets defaults first)
  const updatePracticeData = (updates) => {
    setPracticeData({
      topicIds: null,
      selectedQuestionTypes: [],
      subjectId: null,
      chapterId: null,
      from: null,
      ...updates, // Overwrite with new data
    });
  };

  return (
    <PracticeContext.Provider value={{ practiceData, updatePracticeData }}>
      {children}
    </PracticeContext.Provider>
  );
};

// Custom hook for easier usage
export const usePractice = () => useContext(PracticeContext);
