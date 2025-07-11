export interface Client {
  id: number;
  first_name: string;
  last_name: string;
  email?: string;
  phone?: string;
  date_of_birth?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  family_members: FamilyMember[];
}

export interface FamilyMember {
  id: number;
  client_id: number;
  first_name: string;
  last_name: string;
  date_of_birth?: string;
  relationship_type?: string;
  is_dependent: boolean;
  created_at: string;
  updated_at: string;
}

export interface IncomeStream {
  id: number;
  client_id: number;
  family_member_id?: number;
  description: string;
  income_type: IncomeType;
  frequency: Frequency;
  current_amount: number;
  future_amount?: number;
  retired_amount?: number;
  start_date?: string;
  end_date?: string;
  inflation_adjusted: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface ExpenseCategory {
  id: number;
  client_id: number;
  description: string;
  expense_type: ExpenseType;
  frequency: Frequency;
  current_amount: number;
  future_amount?: number;
  retired_amount?: number;
  start_date?: string;
  end_date?: string;
  inflation_adjusted: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface LumpSum {
  id: number;
  client_id: number;
  description: string;
  amount: number;
  target_date: string;
  lump_sum_type: string;
  inflation_adjusted: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface RetirementProjection {
  id: number;
  client_id: number;
  scenario_name: string;
  retirement_age: number;
  life_expectancy: number;
  total_income_current: number;
  total_expenses_current: number;
  surplus_deficit_current: number;
  total_income_retired: number;
  total_expenses_retired: number;
  surplus_deficit_retired: number;
  required_retirement_fund: number;
  current_retirement_savings: number;
  additional_savings_required: number;
  calculation_metadata?: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export type Frequency = 'weekly' | 'fortnightly' | 'monthly' | 'quarterly' | 'annually';
export type IncomeType = 'employment' | 'investment' | 'pension' | 'business' | 'other';
export type ExpenseType = 'living' | 'accommodation' | 'discretionary' | 'financial' | 'education' | 'insurance' | 'other';

export interface RetirementSummary {
  income_streams: IncomeStream[];
  expense_categories: ExpenseCategory[];
  lump_sums: LumpSum[];
  projections: RetirementProjection[];
}