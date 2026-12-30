import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import Toast from 'react-native-toast-message';
import { AppButton } from '../../components/ui/AppButton';
import { AppInput } from '../../components/ui/AppInput';
import { Card } from '../../components/ui/Card';
import { ErrorBanner } from '../../components/ui/ErrorBanner';
import { useAuth } from '../../context/AuthContext';
import { COLORS, RADIUS, SPACING } from '../../theme/theme';
import { AuthStackParamList } from '../../types/navigation';
import { parseApiError } from '../../utils/errors';

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

export const LoginScreen: React.FC<Props> = ({ navigation }) => {
  const { signInWithBizFolio } = useAuth();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showRegisterCta, setShowRegisterCta] = useState(false);

  const handleLogin = async () => {
    const cleanPhone = phone.trim();
    if (cleanPhone.length < 7) {
      setErrorMsg('Enter your registered BizFolio mobile number.');
      return;
    }
    if (!password) {
      setErrorMsg('Enter your BizFolio password.');
      return;
    }

    setErrorMsg(null);
    setShowRegisterCta(false);
    setLoading(true);
    try {
      await signInWithBizFolio({ phone: cleanPhone, password });
      Toast.show({
        type: 'success',
        text1: 'Welcome back',
        text2: 'Connected live with your BizFolio workshop.',
      });
    } catch (err) {
      const parsed = parseApiError(err);
      setErrorMsg(parsed.message);
      if (parsed.code === 'USER_NOT_REGISTERED_ON_BIZFOLIO') {
        setShowRegisterCta(true);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <LinearGradient
          colors={[COLORS.primaryDark, COLORS.primary, COLORS.primaryLight]}
          style={styles.hero}
        >
          <View style={styles.logoWrap}>
            <Ionicons name="wallet-outline" size={32} color={COLORS.textInverse} />
          </View>
          <Text style={styles.appTitle}>Expense Sculptor</Text>
          <Text style={styles.subtitle}>
            Daily workshop expense tracker &amp; live net profit/loss linked directly with BizFolio
          </Text>
        </LinearGradient>

        <View style={styles.sheet}>
          <Card>
            <View style={styles.badgeRow}>
              <Ionicons name="shield-checkmark" size={16} color={COLORS.profit} />
              <Text style={styles.badgeText}>Omnichannel Login · Powered by BizFolio</Text>
            </View>
            <Text style={styles.cardTitle}>Login with BizFolio</Text>
            <Text style={styles.cardHint}>
              Use your existing BizFolio mobile number and password. Your workshop team and mandal
              collections stay synced automatically.
            </Text>

            {errorMsg ? (
              <ErrorBanner
                message={errorMsg}
                actionLabel={showRegisterCta ? 'Register' : undefined}
                onRetry={
                  showRegisterCta
                    ? () => navigation.navigate('Register', { prefillPhone: phone.trim() })
                    : undefined
                }
              />
            ) : null}

            <AppInput
              label="BizFolio Mobile Number"
              placeholder="e.g. 9876543210"
              keyboardType="phone-pad"
              autoCapitalize="none"
              leftIcon="call-outline"
              value={phone}
              onChangeText={setPhone}
            />

            <AppInput
              label="Password"
              placeholder="Enter your BizFolio password"
              leftIcon="lock-closed-outline"
              isPassword
              value={password}
              onChangeText={setPassword}
              returnKeyType="done"
              onSubmitEditing={handleLogin}
            />

            <AppButton
              title="Login with BizFolio"
              icon="log-in-outline"
              onPress={handleLogin}
              loading={loading}
              style={{ marginTop: 4 }}
            />

            <View style={styles.dividerRow}>
              <View style={styles.line} />
              <Text style={styles.orText}>NEW WORKSHOP?</Text>
              <View style={styles.line} />
            </View>

            <TouchableOpacity
              style={styles.registerBtn}
              onPress={() => navigation.navigate('Register', { prefillPhone: phone.trim() })}
              activeOpacity={0.82}
            >
              <Text style={styles.registerText}>Create new account (BizFolio + Expense)</Text>
              <Ionicons name="arrow-forward" size={16} color={COLORS.primary} />
            </TouchableOpacity>
          </Card>

          <Text style={styles.note}>
            Managers can log in freely even if the owner&apos;s BizFolio plan differs. Billing stays
            100% separate between both apps.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: COLORS.background },
  scroll: { flexGrow: 1, paddingBottom: 32 },
  hero: {
    paddingTop: 64,
    paddingBottom: 56,
    paddingHorizontal: SPACING.xl,
    alignItems: 'center',
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  logoWrap: {
    width: 66,
    height: 66,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  appTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: COLORS.textInverse,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 13.5,
    color: '#DBEAFE',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 20,
    maxWidth: 320,
  },
  sheet: {
    paddingHorizontal: SPACING.lg,
    marginTop: -28,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.profitSoft,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    marginBottom: 12,
  },
  badgeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.profit,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.text,
  },
  cardHint: {
    fontSize: 13,
    color: COLORS.textMuted,
    marginTop: 4,
    marginBottom: 16,
    lineHeight: 19,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 18,
    gap: 10,
  },
  line: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.border,
  },
  orText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textMuted,
    letterSpacing: 0.6,
  },
  registerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1.4,
    borderColor: COLORS.primarySoft,
    backgroundColor: COLORS.primarySoft,
  },
  registerText: {
    color: COLORS.primary,
    fontWeight: '700',
    fontSize: 13.5,
  },
  note: {
    marginTop: 16,
    fontSize: 12,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 18,
    paddingHorizontal: 12,
  },
});
