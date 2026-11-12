import React from 'react';
import { useDirectorStudio } from '../director/hooks/useDirectorStudio';
import { DirectorHeader } from '../director/DirectorHeader';
import { ProductionDeckPanel } from '../director/ProductionDeckPanel';
import { ConceptSheetsStudio } from '../director/ConceptSheetsStudio';
import { StoryboardGrid } from '../director/StoryboardGrid';
import { DirectorSidePanels } from '../director/DirectorSidePanels';
import { DirectorModals } from '../director/DirectorModals';

export default function DirectorAgentPage() {
    const studio = useDirectorStudio();

    return (
        <div className="h-full flex flex-col bg-[#06060c] text-white overflow-hidden select-none font-sans">
            {/* Top Bar Navigation */}
            <DirectorHeader studio={studio} />

            {/* Main Split Workspace */}
            <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden relative">
                {/* Left Panel: Production Deck & Continuity Locks */}
                <ProductionDeckPanel studio={studio} />

                {/* Center / Right: Storyboard Deck or Visual Concept Sheets */}
                <main className="flex-1 flex flex-col min-w-0 bg-[#06060e] relative overflow-hidden">
                    {studio.mainViewMode === 'concept_sheets' ? (
                        <ConceptSheetsStudio studio={studio} />
                    ) : (
                        <StoryboardGrid studio={studio} />
                    )}
                </main>

                {/* Drawers: Astra AI Co-Director & Visual Memory Panel */}
                <DirectorSidePanels studio={studio} />
            </div>

            {/* All Popups & Modals */}
            <DirectorModals studio={studio} />
        </div>
    );
}
