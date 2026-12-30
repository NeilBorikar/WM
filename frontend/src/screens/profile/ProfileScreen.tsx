import React, { useCallback, useState } from 'react';
import {
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import Toast from 'react-native-toast-message';
import { fetchTeam } from '../../api/auth.api';
import { checkServerReady } from '../../api/health.api';
import { updateWorkspaceSettings } from '../../api/workspace.api';
import { AppButton } from '../../components/ui/AppButton';
import { Card } from '../../components/ui/Card';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { ENV } from '../../config/env';
import { useAuth } from '../../context/AuthContext';
import { COLORS, RADIUS, SPACING } from '../../theme/theme';
import { HealthReadyPayload, TeamPayload } from '../../types/domain';
import { parseApiError } from '../../utils/errors';
import { getInitials } from '../../utils/format';

export const ProfileScreen: React.FC = () => {
  const { user, workspace, isOwner, signOut, refreshSession, updateLocalWorkspace } = useAuth();
  const [team, setTeam] = useState<TeamPayload | null>(null);
  const [health, setHealth] = useState<HealthReadyPayload | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [updatingYear, setUpdatingYear] = useState(false);

  const loadProfileData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const [teamRes, healthRes] = await Promise.all([
        fetchTeam(),
        checkServerReady().catch(() => null),
      ]);
      setTeam(teamRes);
      setHealth(healthRes);
      if (isRefresh) await refreshSession();
    } catch {
      // Keep cached display intact if temporarily offline
    } finally {
      setRefreshing(false);
    }
  }, [refreshSession]);

  useFocusEffect(
    useCallback(() => {
      loadProfileData(false);
    }, [loadProfileData])
  );

  const handleSetDefaultYear = async (year: number) => {
    if (!isOwner) return;
    setUpdatingYear(true);
    try {
      const updated = await updateWorkspaceSettings({ defaultSeasonYear: year });
      updateLocalWorkspace(updated);
      Toast.show({ type: 'success', text1: `Default season set to ${year}` });
    } catch (err) {
      Toast.show({ type: 'error', text1: 'Update failed', text2: parseApiError(err).message });
    } finally {
      setUpdatingYear(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Sign out?', 'You can sign right back in with your BizFolio credentials.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: () => signOut() },
    ]);
  };

  const currentYear = new Date().getFullYear();
  const yearOptions = [currentYear + 1, currentYear, currentYear - 1, currentYear - 2];

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Profile &amp; Team</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadProfileData(true)}
            colors={[COLORS.primary]}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* User Identity Card */}
        <Card>
          <View style={styles.profileRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{getInitials(user?.name)}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{user?.name}</Text>
              <Text style={styles.workshop}>{user?.workshopName}</Text>
              <Text style={styles.meta}>
                {user?.phone} · {user?.role === 'owner' ? 'Owner' : 'Manager'}
              </Text>
              {user?.location?.area || user?.location?.city ? (
                <Text style={styles.meta}>
                  {[user.location.area, user.location.city].filter(Boolean).join(', ')}
                </Text>
              ) : null}
            </View>
          </View>
          <View style={styles.planBadgeRow}>
            <View style={styles.planBadge}>
              <Ionicons name="shield-checkmark-outline" size={14} color={COLORS.primary} />
              <Text style={styles.planBadgeText}>
                Expense Plan: {workspace?.plan || 'FREE'} (Independent of BizFolio)
              </Text>
            </View>
          </View>
        </Card>

        {/* Workspace Default Season (Owner only editable) */}
        <SectionHeader title="Workspace Default Season" />
        <Card>
          <Text style={styles.helperText}>
            {isOwner
              ? 'Choose the default Ganeshotsav year shown when your team opens the app.'
              : 'Managed by your workshop owner.'}
          </Text>
          <View style={styles.yearRow}>
            {yearOptions.map((y) => {
              const active = workspace?.defaultSeasonYear === y;
              return (
                <TouchableOpacity
                  key={y}
                  disabled={!isOwner || updatingYear}
                  onPress={() => handleSetDefaultYear(y)}
                  style={[styles.yearChip, active && styles.yearChipActive]}
                >
                  <Text style={[styles.yearText, active && styles.yearTextActive]}>{y}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </Card>

        {/* Live BizFolio Team Directory */}
        <SectionHeader title={`Workshop Team (${team?.totalMembers ?? 1})`} />
        <Card padded={false} style={{ overflow: 'hidden' }}>
          {team?.owner ? (
            <View style={styles.memberRow}>
              <View style={[styles.memberAvatar, { backgroundColor: COLORS.accentSoft }]}>
                <Text style={[styles.memberInitials, { color: COLORS.warning }]}>
                  {getInitials(team.owner.name)}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.memberName}>{team.owner.name}</Text>
                <Text style={styles.memberMeta}>{team.owner.phone}</Text>
              </View>
              <View style={styles.roleBadge}>
                <Text style={styles.roleText}>Owner</Text>
              </View>
            </View>
          ) : null}

          {team?.managers.map((m) => (
            <View key={m.id} style={styles.memberRow}>
              <View style={styles.memberAvatar}>
                <Text style={styles.memberInitials}>{getInitials(m.name)}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.memberName}>{m.name}</Text>
                <Text style={styles.memberMeta}>
                  {m.phone}
                  {!m.isActive ? ' · Inactive' : ''}
                </Text>
              </View>
              <View style={[styles.roleBadge, { backgroundColor: COLORS.surfaceMuted }]}>
                <Text style={[styles.roleText, { color: COLORS.textSecondary }]}>Manager</Text>
              </View>
            </View>
          ))}

          {team && team.managers.length === 0 ? (
            <Text style={styles.noManagers}>
              No managers linked yet. Add managers in BizFolio and they can immediately sign in here
              with their mobile number &amp; password.
            </Text>
          ) : null}
        </Card>

        {/* Live Dual-DB Connectivity Status */}
        <SectionHeader title="Backend Connectivity" />
        <Card>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>API Endpoint</Text>
            <Text style={styles.statusVal} numberOfLines={1}>
              {ENV.API_BASE_URL.replace('/api/v1', '')}
            </Text>
          </View>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Expense DB (Read-Write)</Text>
            <Text
              style={[
                styles.statusBadge,
                {
                  color:
                    health?.databases.expenseDb === 'connected' ? COLORS.profit : COLORS.warning,
                },
              ]}
            >
              {health?.databases.expenseDb || 'checking...'}
            </Text>
          </View>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>BizFolio DB (Read-Only)</Text>
            <Text
              style={[
                styles.statusBadge,
                {
                  color:
                    health?.databases.bizfolioDb === 'connected' ? COLORS.profit : COLORS.warning,
                },
              ]}
            >
              {health?.databases.bizfolioDb || 'checking...'}
            </Text>
          </View>
        </Card>

        <AppButton
          title="Sign Out"
          variant="danger"
          icon="log-out-outline"
          onPress={handleLogout}
          style={{ marginTop: 22 }}
        />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: {
    paddingTop: 52,
    paddingBottom: 14,
    paddingHorizontal: SPACING.lg,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  title: { fontSize: 22, fontWeight: '800', color: COLORS.text },
  scroll: { padding: SPACING.lg, paddingBottom: 40 },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: COLORS.textInverse, fontSize: 22, fontWeight: '800' },
  name: { fontSize: 18, fontWeight: '800', color: COLORS.text },
  workshop: { fontSize: 14, fontWeight: '700', color: COLORS.primaryLight, marginTop: 1 },
  meta: { fontSize: 12.5, color: COLORS.textMuted, marginTop: 2 },
  planBadgeRow: { marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: COLORS.surfaceMuted },
  planBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primarySoft,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
  },
  planBadgeText: { fontSize: 12, fontWeight: '700', color: COLORS.primary },
  helperText: { fontSize: 12.5, color: COLORS.textMuted, marginBottom: 10 },
  yearRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  yearChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
  },
  yearChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  yearText: { fontSize: 13, fontWeight: '700', color: COLORS.textSecondary },
  yearTextActive: { color: COLORS.textInverse },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surfaceMuted,
  },
  memberAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberInitials: { fontSize: 14, fontWeight: '800', color: COLORS.primary },
  memberName: { fontSize: 14.5, fontWeight: '700', color: COLORS.text },
  memberMeta: { fontSize: 12, color: COLORS.textMuted, marginTop: 1 },
  roleBadge: {
    backgroundColor: COLORS.accentSoft,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
  },
  roleText: { fontSize: 11, fontWeight: '700', color: COLORS.warning },
  noManagers: { padding: SPACING.md, fontSize: 12.5, color: COLORS.textMuted, lineHeight: 18 },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  statusLabel: { fontSize: 13, color: COLORS.textSecondary, fontWeight: '500' },
  statusVal: { fontSize: 12, color: COLORS.text, fontWeight: '600', maxWidth: '58%' },
  statusBadge: { fontSize: 12.5, fontWeight: '800', textTransform: 'capitalize' },
});
