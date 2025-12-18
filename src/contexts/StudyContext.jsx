import React, { createContext, useState, useContext } from "react";

const StudyContext = createContext();

export const StudyProvider = ({ children }) => {
    const [studyData, setStudyData] = useState({
        subjectId: null,
        subjectName: null,
        chapterId: null,
        chapterName: null,
    });

    const updateStudyData = (updates) => {
        setStudyData((prev) => ({
            ...prev,
            ...updates,
        }));
    };

    return (
        <StudyContext.Provider value={{ studyData, updateStudyData }}>
            {children}
        </StudyContext.Provider>
    );
};

export const useStudy = () => useContext(StudyContext);
