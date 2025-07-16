"""
Script to create an enhanced risk questionnaire with proper capacity vs tolerance questions
"""

def get_enhanced_questions():
    """
    Returns a comprehensive set of questions that properly assess both 
    risk tolerance (psychological willingness) and risk capacity (financial ability)
    """
    
    return [
        # ========== RISK TOLERANCE QUESTIONS (Psychological) ==========
        {
            "section_name": "Risk Tolerance",
            "question_text": "If your investment portfolio lost 20% of its value in one month, what would you do?",
            "question_type": "multiple_choice",
            "risk_factor": "risk_tolerance",
            "order_index": 1,
            "weight": 2.0,
            "help_text": "This helps us understand your emotional response to market volatility",
            "options": [
                {"option_text": "Sell everything to prevent further losses", "score": 0, "order_index": 1},
                {"option_text": "Sell some investments to reduce risk", "score": 3, "order_index": 2},
                {"option_text": "Hold and wait for recovery", "score": 6, "order_index": 3},
                {"option_text": "Buy more while prices are low", "score": 10, "order_index": 4}
            ]
        },
        {
            "section_name": "Risk Tolerance",
            "question_text": "How do you feel about investment risk in general?",
            "question_type": "scale",
            "risk_factor": "risk_tolerance",
            "order_index": 2,
            "weight": 1.5,
            "help_text": "Rate from 1 (very uncomfortable) to 10 (very comfortable)",
            "min_value": 1,
            "max_value": 10
        },
        {
            "section_name": "Risk Tolerance",
            "question_text": "Would you prefer a guaranteed return of 4% or a 50/50 chance of either 0% or 12%?",
            "question_type": "multiple_choice",
            "risk_factor": "risk_tolerance",
            "order_index": 3,
            "weight": 1.5,
            "options": [
                {"option_text": "Guaranteed 4%", "score": 2, "order_index": 1},
                {"option_text": "50/50 chance of 0% or 12%", "score": 8, "order_index": 2}
            ]
        },
        {
            "section_name": "Risk Tolerance",
            "question_text": "How often do you check your investment values?",
            "question_type": "multiple_choice",
            "risk_factor": "risk_tolerance",
            "order_index": 4,
            "weight": 1.0,
            "options": [
                {"option_text": "Daily", "score": 2, "order_index": 1},
                {"option_text": "Weekly", "score": 4, "order_index": 2},
                {"option_text": "Monthly", "score": 6, "order_index": 3},
                {"option_text": "Quarterly or less", "score": 8, "order_index": 4}
            ]
        },
        
        # ========== RISK CAPACITY QUESTIONS (Financial Ability) ==========
        {
            "section_name": "Risk Capacity",
            "question_text": "What percentage of your total net worth is available for long-term investment?",
            "question_type": "multiple_choice",
            "risk_factor": "risk_capacity",
            "order_index": 5,
            "weight": 2.0,
            "help_text": "This helps us understand your financial ability to take risk",
            "options": [
                {"option_text": "Less than 25%", "score": 2, "order_index": 1},
                {"option_text": "25-50%", "score": 4, "order_index": 2},
                {"option_text": "50-75%", "score": 7, "order_index": 3},
                {"option_text": "More than 75%", "score": 10, "order_index": 4}
            ]
        },
        {
            "section_name": "Risk Capacity",
            "question_text": "How many months of living expenses do you have in emergency savings?",
            "question_type": "multiple_choice",
            "risk_factor": "risk_capacity",
            "order_index": 6,
            "weight": 2.0,
            "options": [
                {"option_text": "Less than 3 months", "score": 0, "order_index": 1},
                {"option_text": "3-6 months", "score": 4, "order_index": 2},
                {"option_text": "6-12 months", "score": 7, "order_index": 3},
                {"option_text": "More than 12 months", "score": 10, "order_index": 4}
            ]
        },
        {
            "section_name": "Risk Capacity",
            "question_text": "What is your current employment situation?",
            "question_type": "multiple_choice",
            "risk_factor": "risk_capacity",
            "order_index": 7,
            "weight": 1.5,
            "options": [
                {"option_text": "Unemployed or unstable income", "score": 0, "order_index": 1},
                {"option_text": "Part-time or contract work", "score": 3, "order_index": 2},
                {"option_text": "Full-time employment", "score": 6, "order_index": 3},
                {"option_text": "Self-employed with stable income", "score": 7, "order_index": 4},
                {"option_text": "Multiple income sources", "score": 10, "order_index": 5}
            ]
        },
        {
            "section_name": "Risk Capacity",
            "question_text": "Do you have any major financial obligations in the next 5 years? (e.g., home purchase, education)",
            "question_type": "yes_no",
            "risk_factor": "risk_capacity",
            "order_index": 8,
            "weight": 1.5,
            "help_text": "Major upcoming expenses reduce your capacity to take investment risk"
        },
        
        # ========== TIME HORIZON QUESTIONS ==========
        {
            "section_name": "Time Horizon",
            "question_text": "When do you expect to need to access these invested funds?",
            "question_type": "multiple_choice",
            "risk_factor": "time_horizon",
            "order_index": 9,
            "weight": 2.0,
            "options": [
                {"option_text": "Within 2 years", "score": 0, "order_index": 1},
                {"option_text": "2-5 years", "score": 3, "order_index": 2},
                {"option_text": "5-10 years", "score": 6, "order_index": 3},
                {"option_text": "10-20 years", "score": 8, "order_index": 4},
                {"option_text": "20+ years", "score": 10, "order_index": 5}
            ]
        },
        {
            "section_name": "Time Horizon",
            "question_text": "At what age do you plan to retire?",
            "question_type": "numerical",
            "risk_factor": "time_horizon",
            "order_index": 10,
            "weight": 1.0,
            "min_value": 50,
            "max_value": 80,
            "help_text": "Enter your expected retirement age"
        },
        
        # ========== INVESTMENT KNOWLEDGE QUESTIONS ==========
        {
            "section_name": "Investment Knowledge",
            "question_text": "How would you rate your investment knowledge?",
            "question_type": "scale",
            "risk_factor": "knowledge",
            "order_index": 11,
            "weight": 1.0,
            "help_text": "Rate from 1 (beginner) to 10 (expert)",
            "min_value": 1,
            "max_value": 10
        },
        {
            "section_name": "Investment Knowledge",
            "question_text": "Which of these investment concepts are you familiar with? (Select all that apply)",
            "question_type": "text",
            "risk_factor": "knowledge",
            "order_index": 12,
            "weight": 0.5,
            "help_text": "E.g., diversification, asset allocation, compound interest, etc."
        },
        
        # ========== GOALS & OBJECTIVES ==========
        {
            "section_name": "Goals & Objectives",
            "question_text": "What is your primary investment goal?",
            "question_type": "multiple_choice",
            "risk_factor": "goals",
            "order_index": 13,
            "weight": 1.5,
            "options": [
                {"option_text": "Preserve capital", "score": 2, "order_index": 1},
                {"option_text": "Generate income", "score": 4, "order_index": 2},
                {"option_text": "Balanced growth and income", "score": 6, "order_index": 3},
                {"option_text": "Aggressive growth", "score": 10, "order_index": 4}
            ]
        },
        
        # ========== BEHAVIORAL FINANCE QUESTIONS ==========
        {
            "section_name": "Behavioral Assessment",
            "question_text": "Your friend gives you a hot stock tip. What do you do?",
            "question_type": "multiple_choice",
            "risk_factor": "risk_tolerance",
            "order_index": 14,
            "weight": 1.0,
            "help_text": "This helps us understand your decision-making process",
            "options": [
                {"option_text": "Invest immediately - they're usually right", "score": 2, "order_index": 1},
                {"option_text": "Research it thoroughly before deciding", "score": 8, "order_index": 2},
                {"option_text": "Politely decline - I stick to my strategy", "score": 6, "order_index": 3},
                {"option_text": "Ask my financial advisor", "score": 10, "order_index": 4}
            ]
        },
        {
            "section_name": "Behavioral Assessment",
            "question_text": "You've made a 50% gain on an investment in 6 months. What do you do?",
            "question_type": "multiple_choice",
            "risk_factor": "risk_tolerance",
            "order_index": 15,
            "weight": 1.0,
            "options": [
                {"option_text": "Sell everything and take profits", "score": 3, "order_index": 1},
                {"option_text": "Sell half and let the rest ride", "score": 7, "order_index": 2},
                {"option_text": "Hold - it might go higher", "score": 5, "order_index": 3},
                {"option_text": "Buy more if fundamentals are still strong", "score": 9, "order_index": 4}
            ]
        }
    ]