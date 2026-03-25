export const COLORS = {
    primary: "#2563EB", // Royal Blue
    secondary: "#10B981", // Emerald Green
    background: "#F1F8FF", // Alice Blue
    surface: "#FFFFFF",
    text: {
        primary: "#111827", // Gray 900
        secondary: "#6B7280", // Gray 500
        light: "#FFFFFF",
    },
    border: "#E5E7EB", // Gray 200
    success: "#32CD32",
    error: "#EF4444",
    warning: "#F59E0B",
    info: "#3B82F6",

    // Subject specific colors
    subjects: {
        biology: {
            primary: "#32CD32",
            dark: "#1E7A1E",
            light: "#E8F5E9",
        },
        physics: {
            primary: "#B57170",
            dark: "#8A5756",
            light: "#FBE9E7",
        },
        chemistry: {
            primary: "#E1AD01",
            dark: "#B88A00",
            light: "#FFF8E1",
        },
    }
};

export const FONTS = {
    sizes: {
        xs: 12,
        sm: 14,
        md: 16,
        lg: 18,
        xl: 20,
        xxl: 24,
        xxxl: 30,
    },
    weights: {
        regular: "400",
        medium: "500",
        semibold: "600",
        bold: "700",
    },
    family: {
        regular: 'Poppins-SemiBold',
        medium: 'Poppins-Medium',
        semibold: 'Poppins-SemiBold',
        bold: 'Poppins-Bold',
        extrabold: 'Poppins-ExtraBold',
        italic: 'Poppins-Italic',
    },
};

export const SPACING = {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
};

export const SHADOWS = {
    sm: {
        shadowColor: "#000",
        shadowOffset: {
            width: 0,
            height: 1,
        },
        shadowOpacity: 0.18,
        shadowRadius: 1.0,
        elevation: 1,
    },
    md: {
        shadowColor: "#000",
        shadowOffset: {
            width: 0,
            height: 2,
        },
        shadowOpacity: 0.25,
        shadowRadius: 3.84,
        elevation: 5,
    },
};

export const LAYOUT = {
    borderRadius: {
        sm: 8,
        md: 12,
        lg: 16,
        xl: 24,
        pill: 9999,
    },
};

// Height of the floating bottom tab bar (used to calculate scroll padding)
export const TAB_BAR_HEIGHT = 65;
