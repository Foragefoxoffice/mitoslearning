// src/components/SystemSafeWrapper.js
import React from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function SystemSafeWrapper({ children }) {
    const insets = useSafeAreaInsets();

    return (
        <View style={{ flex: 1, backgroundColor: "#ffffff" }}>
            {children}

            {/* White background for system navigation area */}
            <View
                style={{
                    position: "absolute",
                    bottom: 0,
                    left: 0,
                    right: 0,
                    height: insets.bottom,
                    backgroundColor: "#ffffff",
                }}
            />
        </View>
    );
}
