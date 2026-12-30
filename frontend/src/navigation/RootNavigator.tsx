import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { LoadingState } from '../components/ui/LoadingState';
import { useAuth } from '../context/AuthContext';
import { COLORS } from '../theme/theme';
import { AppStackParamList } from '../types/navigation';
import { CategoryDetailScreen } from '../screens/categories/CategoryDetailScreen';
import { AddEditExpenseScreen } from '../screens/expenses/AddEditExpenseScreen';
import { AuthStack } from './AuthStack';
import { MainTabs } from './MainTabs';

const AppStack = createNativeStackNavigator<AppStackParamList>();

export const RootNavigator: React.FC = () => {
  const { isAuthenticated, isHydrating } = useAuth();

  if (isHydrating) {
    return <LoadingState label="Opening Expense Sculptor..." />;
  }

  return (
    <NavigationContainer>
      {!isAuthenticated ? (
        <AuthStack />
      ) : (
        <AppStack.Navigator
          screenOptions={{
            headerStyle: { backgroundColor: COLORS.surface },
            headerTintColor: COLORS.primary,
            headerTitleStyle: { fontWeight: '800', color: COLORS.text },
            headerShadowVisible: false,
          }}
        >
          <AppStack.Screen
            name="MainTabs"
            component={MainTabs}
            options={{ headerShown: false }}
          />
          <AppStack.Screen
            name="AddEditExpense"
            component={AddEditExpenseScreen}
            options={({ route }) => ({
              title: route.params?.expense ? 'Edit Expense' : 'Add Expense',
              presentation: 'modal',
            })}
          />
          <AppStack.Screen
            name="CategoryDetail"
            component={CategoryDetailScreen}
            options={({ route }) => ({
              title: route.params.category.name,
            })}
          />
        </AppStack.Navigator>
      )}
    </NavigationContainer>
  );
};
