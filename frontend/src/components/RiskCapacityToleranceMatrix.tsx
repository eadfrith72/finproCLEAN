import React from 'react';
import { 
  AlertTriangle, 
  TrendingUp, 
  Shield, 
  Target,
  AlertCircle,
  CheckCircle,
  XCircle
} from 'lucide-react';

interface RiskProfile {
  id: number;
  name: string;
  risk_tolerance: number; // 0-100
  risk_capacity: number;  // 0-100
  recommended_profile?: string;
}

interface MatrixQuadrant {
  name: string;
  description: string;
  color: string;
  bgColor: string;
  icon: React.ReactNode;
  recommendation: string;
}

interface RiskCapacityToleranceMatrixProps {
  profiles: RiskProfile[];
  showRecommendations?: boolean;
  interactive?: boolean;
  onProfileClick?: (profile: RiskProfile) => void;
}

const quadrants: { [key: string]: MatrixQuadrant } = {
  highHigh: {
    name: "Ideal Match",
    description: "High capacity and high tolerance",
    color: "text-green-700",
    bgColor: "bg-green-100",
    icon: <CheckCircle className="w-5 h-5 text-green-600" />,
    recommendation: "Optimal for growth-oriented strategies. Both willing and able to take on investment risk."
  },
  highLow: {
    name: "Conservative by Choice",
    description: "High capacity but low tolerance",
    color: "text-blue-700",
    bgColor: "bg-blue-100",
    icon: <Shield className="w-5 h-5 text-blue-600" />,
    recommendation: "Has the ability to take risk but prefers not to. Respect their conservative preference while educating about opportunities."
  },
  lowHigh: {
    name: "Risk Mismatch",
    description: "Low capacity but high tolerance",
    color: "text-red-700",
    bgColor: "bg-red-100",
    icon: <AlertTriangle className="w-5 h-5 text-red-600" />,
    recommendation: "Wants to take more risk than they can afford. Requires careful counseling to align expectations with reality."
  },
  lowLow: {
    name: "Conservative Necessity",
    description: "Low capacity and low tolerance",
    color: "text-gray-700",
    bgColor: "bg-gray-100",
    icon: <Shield className="w-5 h-5 text-gray-600" />,
    recommendation: "Limited ability and willingness to take risk. Focus on capital preservation and modest growth."
  }
};

export default function RiskCapacityToleranceMatrix({
  profiles,
  showRecommendations = true,
  interactive = false,
  onProfileClick
}: RiskCapacityToleranceMatrixProps) {
  
  const getQuadrant = (tolerance: number, capacity: number): string => {
    if (tolerance >= 50 && capacity >= 50) return 'highHigh';
    if (tolerance < 50 && capacity >= 50) return 'highLow';
    if (tolerance >= 50 && capacity < 50) return 'lowHigh';
    return 'lowLow';
  };

  const getProfileInitials = (name: string): string => {
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  // Count profiles in each quadrant
  const quadrantCounts = profiles.reduce((acc, profile) => {
    const quadrant = getQuadrant(profile.risk_tolerance, profile.risk_capacity);
    acc[quadrant] = (acc[quadrant] || 0) + 1;
    return acc;
  }, {} as { [key: string]: number });

  // Find the most concerning quadrant
  const hasMismatch = quadrantCounts.lowHigh > 0;

  return (
    <div className="space-y-6">
      {/* Header Alert */}
      {hasMismatch && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex items-start space-x-3">
            <AlertTriangle className="w-5 h-5 text-red-600 mt-0.5" />
            <div>
              <h4 className="font-medium text-red-900">Risk Mismatch Detected</h4>
              <p className="text-sm text-red-700 mt-1">
                {quadrantCounts.lowHigh} {quadrantCounts.lowHigh === 1 ? 'profile has' : 'profiles have'} higher 
                risk tolerance than capacity. This requires careful attention.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Matrix Visualization */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Risk Capacity vs Tolerance Matrix</h3>
        
        <div className="relative">
          {/* Axis Labels */}
          <div className="absolute -left-16 top-1/2 -translate-y-1/2 -rotate-90 text-sm font-medium text-gray-600">
            Risk Tolerance →
          </div>
          <div className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-8 text-sm font-medium text-gray-600">
            Risk Capacity →
          </div>

          {/* Matrix Grid */}
          <div className="relative w-full aspect-square max-w-lg mx-auto">
            <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 gap-1 bg-gray-200 p-1 rounded-lg">
              {/* Quadrants */}
              <div className={`${quadrants.highLow.bgColor} rounded-tl-lg p-4 relative`}>
                <div className="absolute top-2 left-2 text-xs font-medium text-blue-700">
                  Conservative by Choice
                </div>
                {quadrantCounts.highLow > 0 && (
                  <div className="absolute bottom-2 right-2 bg-blue-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs font-bold">
                    {quadrantCounts.highLow}
                  </div>
                )}
              </div>
              
              <div className={`${quadrants.highHigh.bgColor} rounded-tr-lg p-4 relative`}>
                <div className="absolute top-2 right-2 text-xs font-medium text-green-700">
                  Ideal Match
                </div>
                {quadrantCounts.highHigh > 0 && (
                  <div className="absolute bottom-2 right-2 bg-green-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs font-bold">
                    {quadrantCounts.highHigh}
                  </div>
                )}
              </div>
              
              <div className={`${quadrants.lowLow.bgColor} rounded-bl-lg p-4 relative`}>
                <div className="absolute bottom-2 left-2 text-xs font-medium text-gray-700">
                  Conservative Necessity
                </div>
                {quadrantCounts.lowLow > 0 && (
                  <div className="absolute top-2 left-2 bg-gray-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs font-bold">
                    {quadrantCounts.lowLow}
                  </div>
                )}
              </div>
              
              <div className={`${quadrants.lowHigh.bgColor} rounded-br-lg p-4 relative`}>
                <div className="absolute bottom-2 right-2 text-xs font-medium text-red-700">
                  Risk Mismatch
                </div>
                {quadrantCounts.lowHigh > 0 && (
                  <div className="absolute top-2 right-2 bg-red-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs font-bold">
                    {quadrantCounts.lowHigh}
                  </div>
                )}
              </div>
            </div>

            {/* Plot Profiles */}
            {profiles.map((profile, index) => {
              const x = (profile.risk_capacity / 100) * 100;
              const y = 100 - (profile.risk_tolerance / 100) * 100; // Invert Y axis
              
              return (
                <div
                  key={profile.id}
                  className={`absolute w-10 h-10 transform -translate-x-1/2 -translate-y-1/2 ${
                    interactive ? 'cursor-pointer hover:scale-110' : ''
                  } transition-transform`}
                  style={{
                    left: `${x}%`,
                    top: `${y}%`,
                    zIndex: 10 + index
                  }}
                  onClick={() => interactive && onProfileClick && onProfileClick(profile)}
                >
                  <div className="relative">
                    <div className="w-10 h-10 rounded-full bg-white shadow-lg border-2 border-gray-300 flex items-center justify-center">
                      <span className="text-xs font-bold text-gray-700">
                        {getProfileInitials(profile.name)}
                      </span>
                    </div>
                    {interactive && (
                      <div className="absolute -bottom-6 left-1/2 transform -translate-x-1/2 whitespace-nowrap">
                        <span className="text-xs text-gray-600">{profile.name}</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Axis lines */}
            <div className="absolute top-1/2 left-0 right-0 border-t-2 border-gray-300 pointer-events-none"></div>
            <div className="absolute top-0 bottom-0 left-1/2 border-l-2 border-gray-300 pointer-events-none"></div>
            
            {/* Axis values */}
            <div className="absolute -bottom-6 left-0 text-xs text-gray-500">0</div>
            <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 text-xs text-gray-500">50</div>
            <div className="absolute -bottom-6 right-0 text-xs text-gray-500">100</div>
            
            <div className="absolute top-0 -left-6 text-xs text-gray-500">100</div>
            <div className="absolute top-1/2 -left-6 -translate-y-1/2 text-xs text-gray-500">50</div>
            <div className="absolute bottom-0 -left-6 text-xs text-gray-500">0</div>
          </div>
        </div>

        {/* Legend */}
        <div className="mt-8 grid grid-cols-2 gap-4">
          <div className="flex items-center space-x-2">
            <div className="w-4 h-4 bg-gray-300 rounded-full"></div>
            <span className="text-sm text-gray-600">Individual Profile</span>
          </div>
          <div className="flex items-center space-x-2">
            <TrendingUp className="w-4 h-4 text-gray-600" />
            <span className="text-sm text-gray-600">Higher values = More risk</span>
          </div>
        </div>
      </div>

      {/* Quadrant Explanations */}
      {showRecommendations && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Object.entries(quadrants).map(([key, quadrant]) => {
            const count = quadrantCounts[key] || 0;
            const hasProfiles = count > 0;
            
            return (
              <div
                key={key}
                className={`rounded-lg border p-4 ${
                  hasProfiles ? 'border-gray-300 bg-white' : 'border-gray-200 bg-gray-50 opacity-60'
                }`}
              >
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center space-x-2">
                    {quadrant.icon}
                    <h4 className={`font-medium ${quadrant.color}`}>
                      {quadrant.name}
                    </h4>
                  </div>
                  {hasProfiles && (
                    <span className="text-sm font-medium text-gray-600">
                      {count} {count === 1 ? 'profile' : 'profiles'}
                    </span>
                  )}
                </div>
                <p className="text-sm text-gray-600 mb-2">{quadrant.description}</p>
                {hasProfiles && (
                  <div className={`${quadrant.bgColor} rounded-lg p-3`}>
                    <p className="text-sm">{quadrant.recommendation}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Overall Recommendations */}
      {profiles.length > 1 && (
        <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
          <h4 className="font-medium text-blue-900 mb-2 flex items-center">
            <Target className="w-5 h-5 mr-2" />
            Portfolio Strategy Recommendations
          </h4>
          <ul className="space-y-2 text-sm text-blue-800">
            {quadrantCounts.lowHigh > 0 && (
              <li className="flex items-start">
                <AlertCircle className="w-4 h-4 mt-0.5 mr-2 flex-shrink-0" />
                Address risk mismatches through education and conservative portfolio construction
              </li>
            )}
            {quadrantCounts.highLow > 0 && (
              <li className="flex items-start">
                <AlertCircle className="w-4 h-4 mt-0.5 mr-2 flex-shrink-0" />
                Respect conservative preferences while highlighting growth opportunities
              </li>
            )}
            {Object.keys(quadrantCounts).length > 1 && (
              <li className="flex items-start">
                <AlertCircle className="w-4 h-4 mt-0.5 mr-2 flex-shrink-0" />
                Consider separate strategies for family members in different quadrants
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}