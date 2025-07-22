import React from 'react';
import { Routes, Route } from 'react-router-dom';
import DocumentList from '../components/documents/DocumentList';
import DocumentListBasic from '../components/documents/DocumentListBasic';
import DocumentListStyled from '../components/documents/DocumentListStyled';
import DocumentListMinimal from '../components/documents/DocumentListMinimal';
import DocumentListStep1 from '../components/documents/DocumentListStep1';
import DocumentListStep2 from '../components/documents/DocumentListStep2';
import TemplateManagement from '../components/documents/TemplateManagement';
import DocumentGenerationWizard from '../components/documents/DocumentGenerationWizard';
import DocumentGenerationWizardStyled from '../components/documents/DocumentGenerationWizardStyled';
import SectionLibrary from '../components/documents/SectionLibrary';

export default function Documents() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <Routes>
        <Route index element={<DocumentListStyled />} />
        <Route path="full" element={<DocumentList />} />
        <Route path="templates" element={<TemplateManagement />} />
        <Route path="sections" element={<SectionLibrary />} />
        <Route path="generate" element={<DocumentGenerationWizardStyled />} />
      </Routes>
    </div>
  );
}