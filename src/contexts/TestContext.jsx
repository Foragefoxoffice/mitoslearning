import React, { createContext, useState } from "react";

export const TestContext = createContext();

export const TestProvider = ({ children }) => {
  const [testData, setTestData] = useState(null);
  const [savedTestData, setSavedTestData] = useState(null); // for My Tests replay/view

  return (
    <TestContext.Provider value={{ testData, setTestData, savedTestData, setSavedTestData }}>
      {children}
    </TestContext.Provider>
  );
};
