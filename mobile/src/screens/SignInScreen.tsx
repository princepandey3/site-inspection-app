import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as LocalAuthentication from 'expo-local-authentication';
import { RootStackParamList } from '../navigation/types';
import { spacing } from '../theme/theme';
import { useInspectionStore } from '../context/InspectionContext';

type Props = NativeStackScreenProps<RootStackParamList, 'SignIn'>;

export default function SignInScreen({ navigation }: Props) {
  const { signIn } = useInspectionStore();
  const [email, setEmail] = useState('rahul.sharma@rowdic.com');
  const [password, setPassword] = useState('Inspect#2024');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSignIn = async () => {
    if (!email.trim() || !password) {
      setErrorMsg('Please enter both your email address and password.');
      return;
    }
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await signIn(email.trim(), password);
      navigation.replace('MainTabs', { screen: 'Home' });
    } catch (err) {
      const msg = (err as Error).message || 'Invalid email or password.';
      setErrorMsg(msg);
      Alert.alert('Sign In Failed', msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleBiometricSignIn = async () => {
    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      if (!hasHardware || !enrolled) {
        Alert.alert(
          'Biometrics Unavailable',
          'Set up fingerprint or Face ID in your phone settings first, or sign in with email and password.'
        );
        return;
      }

      const authRes = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Verify identity to unlock SiteInspect',
        cancelLabel: 'Cancel',
      });
      if (!authRes.success) return;
      await handleSignIn();
    } catch {
      Alert.alert('Biometric Error', 'Unable to verify fingerprint. Please sign in with password.');
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom', 'left', 'right']}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <MaterialIcons name="arrow-back" size={22} color="#0b1c30" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Sign In</Text>
        </View>
        <View style={styles.avatarCircle}>
          <MaterialIcons name="person" size={18} color="#ffffff" />
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Hero */}
        <View style={styles.hero}>
          <View style={styles.logoBox}>
            <MaterialIcons name="hexagon" size={32} color="#fea619" />
          </View>
          <Text style={styles.title}>Welcome Back</Text>
          <Text style={styles.subtitle}>Sign in to access your highway inspections</Text>
        </View>

        {/* Form */}
        <View style={styles.formGroup}>
          <Text style={styles.label}>EMAIL ID</Text>
          <View style={styles.inputBox}>
            <MaterialIcons name="mail" size={20} color="#76777d" />
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              placeholder="engineer@rowdic.com"
              placeholderTextColor="#76777d"
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>PASSWORD</Text>
          <View style={styles.inputBox}>
            <MaterialIcons name="lock" size={20} color="#76777d" />
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              placeholder="Enter your password"
              placeholderTextColor="#76777d"
            />
            <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeBtn}>
              <MaterialIcons
                name={showPassword ? 'visibility-off' : 'visibility'}
                size={20}
                color="#76777d"
              />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.rowBetween}>
          <TouchableOpacity
            style={styles.rememberRow}
            onPress={() => setRememberMe(!rememberMe)}
          >
            <MaterialIcons
              name={rememberMe ? 'check-box' : 'check-box-outline-blank'}
              size={20}
              color={rememberMe ? '#000000' : '#76777d'}
            />
            <Text style={styles.rememberText}>Remember me</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() =>
              Alert.alert('Reset Password', 'Password reset link sent to your registered email.')
            }
          >
            <Text style={styles.forgotText}>Forgot Password?</Text>
          </TouchableOpacity>
        </View>

        {errorMsg && (
          <View
            style={{
              backgroundColor: '#ffdad6',
              borderColor: '#ba1a1a',
              borderWidth: 1,
              borderRadius: 10,
              padding: 12,
              marginBottom: 14,
            }}
          >
            <Text style={{ color: '#410002', fontSize: 13, fontWeight: '600' }}>
              {errorMsg}
            </Text>
          </View>
        )}

        <TouchableOpacity
          style={[styles.primaryBtn, submitting && { opacity: 0.7 }]}
          onPress={handleSignIn}
          disabled={submitting}
          activeOpacity={0.85}
        >
          <Text style={styles.primaryBtnText}>{submitting ? 'Signing In...' : 'Sign In'}</Text>
          <MaterialIcons name="arrow-forward" size={20} color="#fea619" />
        </TouchableOpacity>

        {/* Quick Auth */}
        <View style={styles.dividerRow}>
          <View style={styles.divider} />
          <Text style={styles.dividerText}>OR QUICKLY AUTHENTICATE</Text>
          <View style={styles.divider} />
        </View>

        <TouchableOpacity style={styles.bioBtn} onPress={handleBiometricSignIn} activeOpacity={0.8}>
          <MaterialIcons name="fingerprint" size={22} color="#855300" />
          <Text style={styles.bioBtnText}>Sign in with Biometrics / Face ID</Text>
        </TouchableOpacity>

        <View style={styles.syncPillWrap}>
          <View style={styles.syncPill}>
            <View style={styles.greenDot} />
            <Text style={styles.syncPillText}>Offline Sync Enabled</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9ff' },
  header: {
    height: 64,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f8f9ff',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(229, 238, 255, 0.7)',
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: '#eff4ff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: { fontSize: 20, fontWeight: '700', color: '#0b1c30' },
  avatarCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#000000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: { padding: 24, paddingBottom: 36 },
  hero: { alignItems: 'center', marginBottom: 24 },
  logoBox: {
    width: 64,
    height: 64,
    borderRadius: 16,
    backgroundColor: '#131b2e',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 10,
    elevation: 4,
  },
  title: { fontSize: 24, fontWeight: '700', color: '#0b1c30' },
  subtitle: { fontSize: 14, fontWeight: '600', color: '#45464d', marginTop: 4 },
  formGroup: { marginBottom: 16 },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: '#45464d',
    letterSpacing: 0.6,
    marginBottom: 6,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: 'rgba(198, 198, 205, 0.6)',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 52,
    gap: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  input: { flex: 1, fontSize: 16, fontWeight: '500', color: '#0b1c30' },
  eyeBtn: { padding: 4 },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    marginTop: 2,
  },
  rememberRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rememberText: { fontSize: 14, fontWeight: '600', color: '#45464d' },
  forgotText: { fontSize: 14, fontWeight: '600', color: '#855300' },
  primaryBtn: {
    height: 54,
    backgroundColor: '#131b2e',
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    shadowColor: '#131b2e',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 4,
  },
  primaryBtnText: { color: '#ffffff', fontSize: 16, fontWeight: '700' },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 20,
    gap: 10,
  },
  divider: { flex: 1, height: 1, backgroundColor: 'rgba(198, 198, 205, 0.5)' },
  dividerText: { fontSize: 11, color: '#76777d', fontWeight: '700', letterSpacing: 0.5 },
  bioBtn: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: 'rgba(198, 198, 205, 0.6)',
    borderRadius: 12,
  },
  bioBtnText: { fontSize: 14, fontWeight: '600', color: '#0b1c30' },
  syncPillWrap: { alignItems: 'center', marginTop: 18 },
  syncPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: 'rgba(198, 198, 205, 0.4)',
  },
  greenDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#009668' },
  syncPillText: { fontSize: 11, fontWeight: '700', color: '#45464d' },
});
