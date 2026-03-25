import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ImageBackground,
} from "react-native";
import LinearGradient from "react-native-linear-gradient"; 
import API, { setTokens } from "../utils/api";
import AsyncStorage from "@react-native-async-storage/async-storage";

export default function RegisterScreen({ navigation }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleRegister = async () => {
    if (!email || !password || !confirmPassword) {
      setError("Please fill in all fields.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setError("");
    setIsLoading(true);

    try {
      const response = await API.post("/auth/register", {
        email,
        password,
        name: email.split("@")[0], // simple username
        role: "user",
      });

      const data = response.data;

      if (response.status === 200 || response.status === 201) {
        await setTokens(data.accessToken, data.refreshToken, {
          userId: data.user.id,
          role: data.role,
        });

        await AsyncStorage.setItem("userEmail", data.user.email);
        await AsyncStorage.setItem("userName", data.user.name || "");

        navigation.replace("Home");
      } else {
        setError(data.message || "Registration failed. Please try again.");
      }
    } catch (err) {
      console.log("Register error:", err?.response?.data || err.message);
      const msg =
        err.response?.data?.message || "Something went wrong. Please try again.";
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ImageBackground
      source={require("../assets/image/login-bg.png")}
      style={styles.bg}
      resizeMode="cover"
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.scrollContainer}>
          <View style={styles.container}>
            <Text style={styles.title}>Create Account</Text>
            <Text style={styles.subtitle}>
              Create an account so you can explore all the existing jobs
            </Text>

            <View style={styles.card}>
              <TextInput
                style={styles.input}
                placeholder="Email"
                placeholderTextColor="#9ca3af"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
              />
              <TextInput
                style={styles.input}
                placeholder="Password"
                placeholderTextColor="#9ca3af"
                secureTextEntry
                value={password}
                onChangeText={setPassword}
              />
              <TextInput
                style={styles.input}
                placeholder="Confirm Password"
                placeholderTextColor="#9ca3af"
                secureTextEntry
                value={confirmPassword}
                onChangeText={setConfirmPassword}
              />

              {error ? <Text style={styles.error}>{error}</Text> : null}

              <TouchableOpacity
                style={styles.buttonWrapper}
                onPress={handleRegister}
                disabled={isLoading}
              >
                <LinearGradient
                  colors={["#4f9ef7", "#2563eb"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.button}
                >
                  {isLoading ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.buttonText}>Sign up</Text>
                  )}
                </LinearGradient>
              </TouchableOpacity>

              <View style={styles.footer}>
                <Text style={styles.footerText}>Already have an account?</Text>
                <TouchableOpacity onPress={() => navigation.navigate("Login")}>
                  <Text style={styles.footerLink}> Login</Text>
                </TouchableOpacity>
              </View>

          
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bg: { flex: 1, backgroundColor: "#fff" },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 20,
  },
  container: {
    alignItems: "center",
  },
  title: {
    fontSize: 28,
    fontFamily: 'Poppins-Bold',
    color: "#015C9A",
    textAlign: "center",
    marginBottom: 5,
  },
  subtitle: {
    color: "#000",
    fontSize: 16,
    textAlign: "center",
    marginBottom: 25,
  },
  card: {
    borderRadius: 20,
    padding: 20,
    width: "100%",
  },
  input: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    paddingHorizontal: 15,
    paddingVertical: 12,
    fontSize: 16,
    marginBottom: 15,
  },
  buttonWrapper: { marginTop: 10 },
  button: {
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: "center",
  },
  buttonText: {
    color: "#fff",
    fontFamily: 'Poppins-Bold',
    fontSize: 16,
  },
  error: {
    color: "#ef4444",
    marginBottom: 10,
    textAlign: "center",
  },
  footer: { marginTop: 25, flexDirection: "row", justifyContent: "center" },
  footerText: { color: "#6b7280" },
  footerLink: { color: "#2563eb", fontFamily: 'Poppins-Bold' },
  socialContainer: {
    marginTop: 30,
    alignItems: "center",
  },
  socialTitle: {
    color: "#2563eb",
    fontFamily: 'Poppins-SemiBold',
    marginBottom: 10,
  },
  iconRow: {
    flexDirection: "row",
    justifyContent: "center",
  },
  icon: {
    height: 40,
    width: 40,
    borderRadius: 10,
    backgroundColor: "#f3f4f6",
    alignItems: "center",
    justifyContent: "center",
    marginHorizontal: 8,
  },
});
