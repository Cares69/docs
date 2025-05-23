const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

async function runTests() {
    console.log("Starting tests with revised test_app.js...");

    const results = {
        loadErrors: [],
        consoleLogs: [], // To capture console.log
        initialState: {},
        interactionErrors: [], // Will also capture console.error
        outputVerification: {}
    };

    try {
        const htmlPath = path.resolve(__dirname, 'index.html');
        const htmlContent = fs.readFileSync(htmlPath, 'utf-8');
        
        const dom = new JSDOM(htmlContent, {
            runScripts: "dangerously",
            resources: "usable",
            beforeParse(window) {
                // Mock console.log
                window.console.log = (message, ...optionalParams) => {
                    const fullMessage = [message, ...optionalParams].join(' ');
                    // console.log(`SCRIPT.CONSOLE.LOG: ${fullMessage}`); // For debugging the test script itself
                    results.consoleLogs.push(fullMessage);
                };
                // Mock window.alert
                window.alert = (message) => {
                    // console.log(`SCRIPT.ALERT: ${message}`); // For debugging the test script itself
                    results.interactionErrors.push(`Alert shown: ${message}`);
                };
                // Mock console.error
                window.console.error = (message, ...optionalParams) => {
                    const fullMessage = [message, ...optionalParams].join(' ');
                    // console.error(`SCRIPT.CONSOLE.ERROR: ${fullMessage}`); // For debugging the test script itself
                    results.interactionErrors.push(`Console error: ${fullMessage}`);
                };
            }
        });

        const window = dom.window;
        const document = window.document;

        await new Promise(resolve => {
            if (document.readyState === 'complete') {
                resolve();
            } else {
                document.addEventListener('DOMContentLoaded', resolve, { once: true });
            }
        });
        
        await new Promise(resolve => setTimeout(resolve, 200)); // Increased timeout slightly for more complex script

        // 1. Load and Initial State (already captured by console logs from script.js)
        const scriptTag = document.querySelector('script[src="script.js"]');
        if (!scriptTag) {
            results.loadErrors.push("script.js tag not found in HTML.");
        }
        
        const resultsSection = document.getElementById('resultsSection');
        const summarySection = document.getElementById('summarySection');
        const numExtractionsInput = document.getElementById('numExtractions');

        results.initialState.resultsSectionVisible = resultsSection ? resultsSection.style.display !== 'none' : 'not found';
        results.initialState.summarySectionVisible = summarySection ? summarySection.style.display !== 'none' : 'not found';
        results.initialState.numExtractionsValue = numExtractionsInput ? numExtractionsInput.value : 'not found';
        
        // 2. Simulate User Interaction & Calculation
        if (!numExtractionsInput) {
            results.interactionErrors.push("numExtractions input not found.");
        } else {
            numExtractionsInput.value = "5";
        }

        const calculateButton = document.getElementById('calculateButton');
        if (!calculateButton) {
            results.interactionErrors.push("calculateButton not found.");
        } else {
            try {
                const event = new window.MouseEvent('click', { bubbles: true, cancelable: true });
                calculateButton.dispatchEvent(event);
                await new Promise(resolve => setTimeout(resolve, 500)); 
            } catch (e) {
                results.interactionErrors.push(`Error during click/calculation: ${e.message} ${e.stack}`);
            }
        }
        
        // 3. Verify Output
        results.outputVerification.resultsSectionVisibleAfterClick = resultsSection ? resultsSection.style.display !== 'none' : 'not found';
        results.outputVerification.summarySectionVisibleAfterClick = summarySection ? summarySection.style.display !== 'none' : 'not found';

        const totalCasesP = document.getElementById('totalCases');
        results.outputVerification.totalCasesText = totalCasesP ? totalCasesP.textContent : 'not found';
        
        if (resultsSection) {
            results.outputVerification.numResultCases = resultsSection.querySelectorAll('.case-result').length;
            const firstResultCase = resultsSection.querySelector('.case-result');
            if (firstResultCase) {
                results.outputVerification.firstCaseContent = {};
                results.outputVerification.firstCaseContent.htmlSnapshot = firstResultCase.innerHTML.substring(0, 300) + "..."; // Snapshot
                results.outputVerification.firstCaseContent.hasEstrazioneID = firstResultCase.innerHTML.includes("Estrazione ID:");
                results.outputVerification.firstCaseContent.hasNumeriNapoli = firstResultCase.innerHTML.includes("Numeri Napoli:");
                results.outputVerification.firstCaseContent.hasAmbata = firstResultCase.innerHTML.includes("Ambata:");
                results.outputVerification.firstCaseContent.hasAbbinamenti = firstResultCase.innerHTML.includes("Abbinamenti:");
                results.outputVerification.firstCaseContent.hasWheels = firstResultCase.innerHTML.includes("Ruote: MI, PA, RO, NZ, TT");
                
                const naplesNumbersStrongTags = firstResultCase.querySelectorAll('p:nth-of-type(1) strong');
                results.outputVerification.firstCaseContent.highlightedNumbersCount = naplesNumbersStrongTags.length;
                results.outputVerification.firstCaseContent.Es1Es5Highlighted = naplesNumbersStrongTags.length >= 2;
            } else {
                results.outputVerification.firstCaseContent = "No .case-result elements found.";
                results.outputVerification.resultsSectionInnerHTML = resultsSection.innerHTML; // Capture what's inside if no cases
            }
        } else {
            results.outputVerification.resultsSectionContent = "resultsSection not found after click.";
        }

    } catch (e) {
        results.loadErrors.push(`Critical test error: ${e.message} ${e.stack}`);
    } finally {
        // Output to console for the live tool output
        console.log("\n--- Test Report (test_app.js) ---");
        console.log("Load Errors:", JSON.stringify(results.loadErrors, null, 2));
        console.log("Console Logs from script.js:", JSON.stringify(results.consoleLogs, null, 2));
        console.log("Initial State:", JSON.stringify(results.initialState, null, 2));
        console.log("Interaction Errors/Alerts (includes console.error from script.js):", JSON.stringify(results.interactionErrors, null, 2));
        console.log("Output Verification:", JSON.stringify(results.outputVerification, null, 2));
        console.log("--- End of Report (test_app.js) ---");

        fs.writeFileSync('test_results.json', JSON.stringify(results, null, 2));
        if (results.loadErrors.length > 0 || results.interactionErrors.some(err => !err.startsWith("Alert shown:"))) {
            // console.error("Test failed with errors."); // This would print to stderr of the node process
        } else {
            // console.log("Tests completed (check report for details).");
        }
    }
}

runTests();
