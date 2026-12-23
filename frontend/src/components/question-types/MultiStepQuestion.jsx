import React, { useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';

export default function MultiStepQuestion({ question, onAnswer, showResult, result }) {
    // Parse steps from assets
    // Expected structure: { steps: [{ prompt, options, answer, explanation }, ...] }
    let steps = [];
    try {
        if (question.assets) {
            const assets = typeof question.assets === 'string' ? JSON.parse(question.assets) : question.assets;
            steps = assets.steps || [];
        }
    } catch (e) {
        console.warn('Failed to parse multi-step assets:', e);
    }

    const [currentStep, setCurrentStep] = useState(0);
    const [stepAnswers, setStepAnswers] = useState({}); // { stepIndex: answer }
    const [stepResults, setStepResults] = useState({}); // { stepIndex: { isCorrect, explanation } }

    // For the currently active step
    const [selectedOption, setSelectedOption] = useState(null);

    // If no steps found, fallback to standard display (should be handled by parent, but safety first)
    if (steps.length === 0) {
        return <div className="text-red-400">Error: Invalid multi-step configuration.</div>;
    }

    const activeStep = steps[currentStep];
    const isLastStep = currentStep === steps.length - 1;

    const normalize = (value) =>
        String(value ?? '')
            .normalize('NFKC')
            .replace(/\s+/g, ' ')
            .trim()
            .toLowerCase();

    // Handle submitting a sub-step
    const handleStepSubmit = () => {
        const answer = activeStep.options[selectedOption];

        // Local validation for sub-steps (we don't hit API until final step usually, 
        // OR we could hit API for every step. 
        // For "Practice" mode, typically we validate locally if we have the answer, 
        // but our API structure expects one final submit.
        // Let's assume we validate locally against `activeStep.answer` for intermediate steps.

        // Warning: `activeStep.answer` might be index or string. Let's assume index for robustness if options provided.
        // If answer is string "A", mapping is hard. Let's assume answer is the correct string or index.
        // Let's standardize on: answer is the CORRECT STRING in the assets JSON.

        const isCorrect = normalize(answer) === normalize(activeStep.answer);

        setStepResults(prev => ({
            ...prev,
            [currentStep]: {
                isCorrect,
                explanation: activeStep.explanation
            }
        }));

        setStepAnswers(prev => ({
            ...prev,
            [currentStep]: answer
        }));

        if (isCorrect) {
            // Auto-advance after small delay if not last step
            if (!isLastStep) {
                setTimeout(() => {
                    setCurrentStep(prev => prev + 1);
                    setSelectedOption(null);
                }, 1500);
            } else {
                // Final step correct — submit all step answers so the backend can verify scoring.
                const finalStepAnswers = { ...stepAnswers, [currentStep]: answer };
                onAnswer({ stepAnswers: finalStepAnswers });
            }
        }
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="progress-panel p-4 flex items-center justify-between mb-2">
                <span className="badge badge-primary">
                    Scaffolded Problem • Level {question.ukLevel}
                </span>
                <span className="text-dark-400 text-sm">
                    Step {currentStep + 1} of {steps.length}
                </span>
            </div>

            {/* Main Prompt (Scenario) */}
            <div className="progress-panel p-6 border-l-4 border-primary-500">
                <p className="text-lg text-dark-100 leading-relaxed whitespace-pre-wrap break-words">{question.prompt}</p>
                {question.imageUrl && (
                    <div className="mt-4 rounded-xl overflow-hidden bg-dark-900/50 border border-dark-700 flex justify-center p-4">
                        <img
                            src={question.imageUrl}
                            alt={`Illustration for: ${question.prompt}`}
                            className="max-h-64 object-contain rounded-lg shadow-lg"
                        />
                    </div>
                )}
            </div>

            {/* Steps History (Completed Steps) */}
            {steps.map((step, index) => {
                if (index > currentStep) return null; // Future steps hidden

                const isCompleted = index < currentStep;
                const isCurrent = index === currentStep;
                const stepResult = stepResults[index];

                return (
                    <div
                        key={index}
                        className={`transition-all duration-500 ${isCurrent ? 'opacity-100 scale-100' : 'opacity-70 grayscale'
                            }`}
                    >
                        <div className="editorial-subpanel p-6">
                            <h3 className="text-sm font-bold text-dark-400 mb-2 uppercase tracking-wide">
                                Step {index + 1}
                            </h3>
                            <p className="text-md text-dark-200 mb-4">{step.prompt}</p>

                            {/* Options */}
                            <div className="space-y-2">
                                {step.options.map((opt, optIdx) => {
                                    const isSelected = isCurrent ? selectedOption === optIdx : stepAnswers[index] === opt;
                                    const isStepCorrect = stepResult?.isCorrect;

                                    // Visual state
                                    let baseClass = "w-full text-left p-3 rounded-lg border text-sm transition-all ";
                                    if (isCompleted) {
                                        // History view
                                        if (isSelected) {
                                            baseClass += "bg-accent-500/20 border-accent-500 text-accent-300";
                                        } else {
                                            baseClass += "bg-dark-800 border-transparent text-dark-500";
                                        }
                                    } else {
                                        // Active view
                                        if (stepResult) {
                                            // Result shown
                                            if (isSelected && isStepCorrect) baseClass += "bg-accent-500/20 border-accent-500 text-accent-300";
                                            else if (isSelected && !isStepCorrect) baseClass += "bg-red-500/20 border-red-500 text-red-300";
                                            else baseClass += "bg-dark-800 border-dark-700 text-dark-400 opacity-50";
                                        } else {
                                            // Selection mode
                                            if (isSelected) baseClass += "bg-primary-500/20 border-primary-500 text-primary-300";
                                            else baseClass += "bg-dark-800 border-dark-600 text-dark-300 hover:border-dark-500";
                                        }
                                    }

                                    return (
                                        <button
                                            key={optIdx}
                                            type="button"
                                            onClick={() => !stepResult && !showResult && isCurrent && setSelectedOption(optIdx)}
                                            disabled={!isCurrent || !!stepResult || showResult}
                                            aria-pressed={isSelected}
                                            className={baseClass}
                                        >
                                            <div className="flex items-center gap-3">
                                                <div className={`w-6 h-6 rounded flex items-center justify-center text-xs ${isSelected ? 'bg-current/20' : 'bg-dark-700'}`}>
                                                    {String.fromCharCode(65 + optIdx)}
                                                </div>
                                                <span>{opt}</span>
                                                {stepResult && isSelected && isStepCorrect && <CheckCircle2 className="ml-auto h-5 w-5" />}
                                                {stepResult && isSelected && !isStepCorrect && <XCircle className="ml-auto h-5 w-5" />}
                                            </div>
                                        </button>
                                    )
                                })}
                            </div>

                            {/* Feedback */}
                            {stepResult && (
                                <div className={`mt-4 p-3 rounded-lg text-sm ${stepResult.isCorrect ? 'bg-accent-500/10 text-accent-300' : 'bg-red-500/10 text-red-300'
                                    }`} role="status" aria-live="polite">
                                    <p className="font-bold mb-1">{stepResult.isCorrect ? 'Correct!' : 'Try Again'}</p>
                                    <p className="opacity-90">{stepResult.explanation}</p>

                                    {!stepResult.isCorrect && (
                                        <button
                                            type="button"
                                            onClick={() => setStepResults(prev => {
                                                const newRes = { ...prev };
                                                delete newRes[index];
                                                return newRes;
                                            })}
                                            className="mt-2 text-xs underline hover:text-white"
                                        >
                                            Retry Step
                                        </button>
                                    )}
                                </div>
                            )}

                            {/* Submit Button for Current Step */}
                            {isCurrent && !stepResult && !showResult && (
                                <button
                                    type="button"
                                    onClick={handleStepSubmit}
                                    disabled={selectedOption === null}
                                    className="mt-4 btn-primary w-full justify-center py-2"
                                >
                                    Check Step
                                </button>
                            )}
                        </div>
                    </div>
                );
            })}

            {/* Final feedback from backend scoring */}
            {showResult && (
                <div className={`p-4 rounded-2xl ${result?.isCorrect
                    ? 'bg-accent-500/10 border border-accent-500/30'
                    : 'bg-amber-500/10 border border-amber-500/30'
                    }`}>
                    <div className="flex items-center gap-2 mb-2">
                        {result?.isCorrect ? (
                            <span className="flex items-center gap-2 text-accent-400 font-medium"><CheckCircle2 className="h-4 w-4" /> Completed</span>
                        ) : (
                            <span className="flex items-center gap-2 text-amber-400 font-medium"><XCircle className="h-4 w-4" /> Not quite</span>
                        )}
                    </div>
                    <p className="text-dark-300 text-sm">{result?.explanation}</p>
                </div>
            )}
        </div>
    );
}
