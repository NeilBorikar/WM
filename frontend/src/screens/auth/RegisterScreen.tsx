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
import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import Toast from 'react-native-toast-message';
import { AppButton } from '../../components/ui/AppButton';
import { AppInput } from '../../components/ui/AppInput';
import { Card } from '../../components/ui/Card';
import { ErrorBanner } from '../../components/ui/ErrorBanner';
import { useAuth } from '../../context/AuthContext';
import { COLORS, SPACING } from '../../theme/theme';
import { AuthStackParamList } from '../../types/navigation';
import { parseApiError } from '../../utils/errors';

type Props = NativeStackScreenProps<AuthStackParamList, 'Register'>;

export const RegisterScreen: React.FC<Props> = ({ navigation, route }) => {
  const { registerAccount } = useAuth();
  const [name, setName] = useState('');
  const [workshopName, setWorkshopName] = useState('');
  const [phone, setPhone] = useState(route.params?.prefillPhone || '');
  const [password, setPassword] = useState('');
  const [area, setArea] = useState('');
  const [city, setCity] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [alreadyExists, setAlreadyExists] = useState(false);

  const handleRegister = async () => {
    if (name.trim().length < 2) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (workshopName.trim().length < 2) {
      setErrorMsg('Please enter your workshop / Karkhana name.');
      return;
    }
    if (phone.trim().length < 7) {
      setErrorMsg('Please enter a valid mobile number.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    setErrorMsg(null);
    setAlreadyExists(false);
    setLoading(true);
    try {
      await registerAccount({
        name: name.trim(),
        workshopName: workshopName.trim(),
        phone: phone.trim(),
        password,
        area: area.trim() || undefined,
        city: city.trim() || undefined,
      });
      Toast.show({
        type: 'success',
        text1: 'Account created',
        text2: 'Registered on BizFolio & default categories ready!',
      });
    } catch (err) {
      const parsed = parseApiError(err);
      setErrorMsg(parsed.message);
      if (parsed.status === 409) {
        setAlreadyExists(true);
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
        <TouchableOpacity style={styles.backRow} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={20} color={COLORS.primary} />
          <Text style={styles.backText}>Back to Login</Text>
        </TouchableOpacity>

        <Text style={styles.title}>Register Workshop</Text>
        <Text style={styles.subtitle}>
          One registration creates your BizFolio account and automatically initializes your Expense
          Sculptor workspace with POP, Colour, Fibre, Prabal Material, Food &amp; Labour.
        </Text>

        <Card>
          {errorMsg ? (
            <ErrorBanner
              message={errorMsg}
              actionLabel={alreadyExists ? 'Go to Login' : undefined}
              onRetry={alreadyExists ? () => navigation.navigate('Login') : undefined}
            />
          ) : null}

          <AppInput
            label="Owner Full Name *"
            placeholder="e.g. Ramesh Kumbhar"
            leftIcon="person-outline"
            value={name}
            onChangeText={setName}
          />
          <AppInput
            label="Workshop / Karkhana Name *"
            placeholder="e.g. Shree Ganesh Kala Kendra"
            leftIcon="storefront-outline"
            value={workshopName}
            onChangeText={setWorkshopName}
          />
          <AppInput
            label="Mobile Number *"
            placeholder="e.g. 9876543210"
            keyboardType="phone-pad"
            leftIcon="call-outline"
            value={phone}
            onChangeText={setPhone}
          />
          <AppInput
            label="Password *"
            placeholder="Minimum 6 characters"
            leftIcon="lock-closed-outline"
            isPassword
            value={password}
            onChangeText={setPassword}
          />
          <View style={styles.row2}>
            <AppInput
              label="Area (Optional)"
              placeholder="e.g. Dadar"
              value={area}
              onChangeText={setArea}
              containerStyle={{ flex: 1 }}
            />
            <AppInput
              label="City (Optional)"
              placeholder="e.g. Mumbai"
              value={city}
              onChangeText={setCity}
              containerStyle={{ flex: 1 }}
            />
          </View>

          <AppButton
            title="Create Account & Start"
            icon="checkmark-circle-outline"
            onPress={handleRegister}
            loading={loading}
          />
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: COLORS.background },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: SPACING.lg,
    paddingTop: 52,
    paddingBottom: 32,
  },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 16,
  },
  backText: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: COLORS.text,
  },
  subtitle: {
    fontSize: 13.5,
    color: COLORS.textMuted,
    marginTop: 6,
    marginBottom: 18,
    lineHeight: 20,
  },
  row2: {
    flexDirection: 'row',
    gap: 10,
  },
});
