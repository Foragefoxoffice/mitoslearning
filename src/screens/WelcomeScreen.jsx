import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';

export default function WelcomeScreen({ navigation }) {
  return (
    <View style={styles.container}>
      <View style={styles.textContainer}>
        <Text style={styles.title}>Discover Your Dream Job Here</Text>
        <Text style={styles.subtitle}>
          Explore all the existing job roles based on your interest and study major.
        </Text>
      </View>

      <View style={styles.buttonRow}>
        <TouchableOpacity
          style={[styles.button, styles.loginButton]}
          onPress={() => navigation.navigate('Login')}
        >
          <Text style={styles.loginText}>Login</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.button, styles.registerButton]}
          onPress={() => navigation.navigate('Register')}
        >
          <Text style={styles.registerText}>Register</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20, backgroundColor: '#f3f4f6' },
  textContainer: { marginBottom: 60 },
  title: { fontSize: 22, fontFamily: 'Poppins-Bold', textAlign: 'center', color: '#1e3a8a', marginBottom: 10 },
  subtitle: { textAlign: 'center', color: '#4b5563', fontSize: 14 },
  buttonRow: { flexDirection: 'row', gap: 10 },
  button: { paddingVertical: 14, borderRadius: 8, width: 130, alignItems: 'center', shadowOpacity: 0.2 },
  loginButton: { backgroundColor: '#2563eb' },
  registerButton: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#2563eb' },
  loginText: { color: '#fff', fontFamily: 'Poppins-SemiBold' },
  registerText: { color: '#2563eb', fontFamily: 'Poppins-SemiBold' },
});
