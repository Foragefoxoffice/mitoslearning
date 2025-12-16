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
  ImageBackground
} from "react-native";
import API, { setTokens } from "../utils/api"; // ✅ use your existing API instance
import AsyncStorage from "@react-native-async-storage/async-storage";

export default function LoginScreen({ navigation }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = async () => {
    if (!email || !password) {
      setError("Please enter your email and password.");
      return;
    }

    setError("");
    setIsLoading(true);

    try {
      const response = await API.post("/auth/login", { email, password });
      const data = response.data;

      if (data?.accessToken && data?.refreshToken) {
        if (data.role !== "user") {
          setError("Access restricted to student users only.");
          setIsLoading(false);
          return;
        }

        // ✅ Store tokens + user info
        await setTokens(data.accessToken, data.refreshToken, {
          userId: data.user.id,
          role: data.role,
        });

        await AsyncStorage.setItem("userEmail", data.user.email);
        await AsyncStorage.setItem("userName", data.user.name || "");

        navigation.replace("MainApp", {
  screen: "Home",
});

      } else {
        setError(data?.message || "Login failed. Please try again.");
      }
    } catch (err) {
      console.log("Login error:", err?.response?.data || err.message);
      const msg =
        err.response?.data?.message || "Something went wrong. Please try again.";
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ImageBackground
      source={require('../assets/image/login-bg.png')} // optional background
      style={styles.bg}
      resizeMode="cover"
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.scrollContainer}>
          <View style={styles.container}>
            <Text style={styles.title}>Login here</Text>
            <Text style={styles.subtitle}>
             Welcome back you’ve
been missed!
            </Text>

            <View style={styles.card}>
              <TextInput
                style={styles.input}
                placeholder="Email Address"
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

              {error ? <Text style={styles.error}>{error}</Text> : null}

              <TouchableOpacity style={styles.button} onPress={handleLogin} disabled={isLoading}>
                {isLoading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.buttonText}>Sign in to your account</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => navigation.navigate('ForgotPassword')}
                style={styles.linkContainer}
              >
                <Text style={styles.link}>Forgot your password?</Text>
              </TouchableOpacity>

              <View style={styles.footer}>
                <Text style={styles.footerText}>Don't have an account?</Text>
                <TouchableOpacity onPress={() => navigation.navigate('Register')}>
                  <Text style={styles.footerLink}> Create account here</Text>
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
  bg: {
    flex: 1,
    backgroundColor: '#fff',
  },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  container: {
    alignItems: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#015C9A',
    textAlign: 'center',
    marginBottom: 5,
  },
  subtitle: {
    color: '#000',
    fontSize: 20,
    textAlign: 'center',
    marginBottom: 25,
    fontWeight: '700',
  },
  card: {
   
    borderRadius: 20,
    padding: 20,
    width: '100%',
  },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    paddingHorizontal: 15,
    paddingVertical: 12,
    fontSize: 16,
    marginBottom: 15,
  },
  button: {
    backgroundColor: '#2563eb',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 10,
  },
  buttonText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 16,
  },
  error: {
    color: '#ef4444',
    marginBottom: 10,
    textAlign: 'center',
  },
  linkContainer: { marginTop: 12, alignItems: 'center' },
  link: { color: '#2563eb', fontWeight: '600' },
  footer: { marginTop: 25, flexDirection: 'row', justifyContent: 'center' },
  footerText: { color: '#6b7280' },
  footerLink: { color: '#2563eb', fontWeight: '700' },
});
