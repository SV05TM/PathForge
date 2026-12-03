const uploadForm = document.querySelector('.main-content form');
const uploadButton = uploadForm.querySelector('button');

const UPLOAD_URL = 'http://localhost:3000/api/transcripts';
const MAX_FILE_SIZE = 10 * 1024 * 1024;

// Input file
const transcriptFile = document.createElement('input');
transcriptFile.type = 'file';
transcriptFile.accept = '.pdf,application/pdf';
transcriptFile.hidden = true;
uploadForm.appendChild(transcriptFile);

// Status message
const fileStatus = document.createElement('p');
fileStatus.setAttribute('role', 'status');
fileStatus.setAttribute('aria-live', 'polite');
fileStatus.textContent = 'No transcript selected.';
uploadForm.insertAdjacentElement('afterend', fileStatus);

// Transcript review section
const reviewSection = document.createElement('section');
reviewSection.className = 'transcript-review';
reviewSection.hidden = true;
fileStatus.insertAdjacentElement('afterend', reviewSection);

// Button for changing the selected file
const changeButton = document.createElement('button');
changeButton.type = 'button';
changeButton.textContent = 'Choose Different File';
changeButton.hidden = true;
uploadForm.appendChild(changeButton);

let selectedFile = null;

// Update messages on the page
function showStatus(message) {
    fileStatus.textContent = message;
}

// Validate the selected PDF
function validateTranscript(file) {
    if (!file) {
        return 'Please select a transcript.';
    }

    if (!file.name.toLowerCase().endsWith('.pdf') ||
        (file.type && file.type !== 'application/pdf')) {
        return 'Only PDF files are accepted.';
    }

    if (file.size === 0) {
        return 'The selected file is empty.';
    }

    if (file.size > MAX_FILE_SIZE) {
        return 'The PDF cannot exceed 10 MB.';
    }

    return null;
}

// Reset the upload interface
function resetSelection() {
    selectedFile = null;
    transcriptFile.value = '';
    uploadButton.textContent = '+ Upload Transcript';
    changeButton.hidden = true;
}

function displayTranscriptReview(result) {
    reviewSection.replaceChildren();
    reviewSection.hidden = false;

    const reviewedCourses = result.courses.map(course => ({
        ...course,
        originalStatus: course.status
    }));

    const heading = document.createElement('h2');
    heading.textContent = 'Transcript Review';
    reviewSection.appendChild(heading);

    const summary = document.createElement('p');
    reviewSection.appendChild(summary);

    // Get unique completed courses after corrections
    function getReviewedCourses() {
        const completed = reviewedCourses
            .filter(course =>
                course.status === 'Completed' &&
                !course.code.includes('----')
            )
            .map(course => course.code);

        return [...new Set(completed)];
    }

    // Update the summary whenever a status changes
    function updateSummary() {
        summary.textContent =
            `${getReviewedCourses().length} completed courses selected | ` +
            `${result.matchedCourses.length} initial catalog matches | ` +
            `${result.unknownCourses.length} initially unmatched`;
    }

    updateSummary();

    const instructions = document.createElement('p');
    instructions.textContent =
        'Review your imported courses and correct their status if necessary.';
    reviewSection.appendChild(instructions);

    const tableContainer = document.createElement('div');
    tableContainer.className = 'transcript-table-container';

    const table = document.createElement('table');
    table.className = 'transcript-table';

    const header = table.createTHead().insertRow();

    for (const title of ['Course', 'Grade', 'Credits', 'Status']) {
        const cell = document.createElement('th');
        cell.textContent = title;
        header.appendChild(cell);
    }

    const tableBody = table.createTBody();

    for (const course of reviewedCourses) {
        const row = tableBody.insertRow();

        row.insertCell().textContent = course.code;
        row.insertCell().textContent = course.grade ?? '—';
        row.insertCell().textContent = course.credits ?? '—';

        const statusCell = row.insertCell();

        // Preserve excluded attempts and unnumbered electives
       if (course.code.includes('----')) {
    statusCell.textContent = 'General transfer credit';
    statusCell.className = 'course-pending';
    continue;
}

if (course.status === 'Excluded') {
    statusCell.textContent = 'Excluded attempt';
    statusCell.className = 'course-failed';
    continue;
}

        // Create editable status dropdown
        const statusSelect = document.createElement('select');
        statusSelect.className = 'course-status-select';
        statusSelect.setAttribute(
            'aria-label',
            `Status for ${course.code}`
        );

        const statuses = [
            'Completed',
            'In progress',
            'Not passed',
            'Needs review'
        ];

        for (const status of statuses) {
            const option = document.createElement('option');
            option.value = status;
            option.textContent = status;

            statusSelect.appendChild(option);
        }

        statusSelect.value = course.status;

        const correction = document.createElement('small');
        correction.className = 'course-correction';

        statusSelect.addEventListener('change', () => {
            course.status = statusSelect.value;

            correction.textContent =
                course.status !== course.originalStatus
                    ? 'Manually corrected'
                    : '';

            updateSummary();
        });

        statusCell.appendChild(statusSelect);
        statusCell.appendChild(correction);
    }

    tableContainer.appendChild(table);
    reviewSection.appendChild(tableContainer);

    if (result.unknownCourses.length > 0) {
        const unmatched = document.createElement('p');

        unmatched.textContent =
            'Initially unmatched courses: ' +
            result.unknownCourses.join(', ');

        reviewSection.appendChild(unmatched);
    }

    // Reset all manual corrections
    const resetButton = document.createElement('button');
    resetButton.type = 'button';
    resetButton.className = 'reset-transcript';
    resetButton.textContent = 'Reset Corrections';

    resetButton.addEventListener('click', () => {
        displayTranscriptReview(result);
    });

    reviewSection.appendChild(resetButton);

    const confirmationStatus = document.createElement('p');
    confirmationStatus.setAttribute('role', 'status');
    reviewSection.appendChild(confirmationStatus);

    // Confirm and recalculate degree progress
    const confirmButton = document.createElement('button');
    confirmButton.type = 'button';
    confirmButton.className = 'confirm-transcript';
    confirmButton.textContent = 'Confirm & View Degree Progress';

    confirmButton.addEventListener('click', async () => {
        const completedCourses = getReviewedCourses();

        if (completedCourses.length === 0) {
            confirmationStatus.textContent =
                'Please select at least one completed course.';
            return;
        }

        confirmButton.disabled = true;
        resetButton.disabled = true;

        const dropdowns = reviewSection.querySelectorAll('select');
        dropdowns.forEach(dropdown => dropdown.disabled = true);

        confirmationStatus.textContent =
            'Recalculating degree progress...';

        try {
            const response = await fetch(
                'http://localhost:3000/api/profile',
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        courses: completedCourses.join(', ')
                    })
                }
            );

            const data = await response.json();

            if (!response.ok || !data.progress) {
                throw new Error(
                    data.error || 'Could not calculate progress.'
                );
            }

            localStorage.setItem(
                'progressData',
                JSON.stringify({
                    ...data,
                    completedCourses: completedCourses,
                    corrections: reviewedCourses
                        .filter(course =>
                            course.status !== course.originalStatus
                        )
                        .map(course => ({
                            code: course.code,
                            originalStatus: course.originalStatus,
                            correctedStatus: course.status
                        }))
                })
            );

            window.location.href = 'progress.html';

        } catch (error) {
            confirmationStatus.textContent =
                `Error: ${error.message}`;
        } finally {
            confirmButton.disabled = false;
            resetButton.disabled = false;
            dropdowns.forEach(dropdown => dropdown.disabled = false);
        }
    });

    reviewSection.appendChild(confirmButton);
}

// Handle file selection
transcriptFile.addEventListener('change', () => {
    const file = transcriptFile.files[0];

    if (!file) return;

    reviewSection.hidden = true;

    const error = validateTranscript(file);

    if (error) {
        resetSelection();
        showStatus(error);
        return;
    }

    selectedFile = file;

    const sizeMB = (file.size / (1024 * 1024)).toFixed(2);

    showStatus(
        `Selected: ${file.name} (${sizeMB} MB). Ready to upload.`
    );

    uploadButton.textContent = 'Upload Selected Transcript';
    changeButton.hidden = false;
});

// Allow students to select another document
changeButton.addEventListener('click', () => {
    transcriptFile.click();
});

// Handle upload button
uploadForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    if (!selectedFile) {
        transcriptFile.click();
        return;
    }

    const error = validateTranscript(selectedFile);

    if (error) {
        showStatus(error);
        return;
    }

    showStatus('Processing transcript...');
    uploadButton.disabled = true;
    changeButton.disabled = true;

    try {
        const response = await fetch(UPLOAD_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/pdf' },
            body: selectedFile
        });

        const result = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(result.error || 'Upload failed.');
        }

        if (!result.progress || !Array.isArray(result.courses)) {
            throw new Error('Server did not return transcript details.');
        }

        showStatus('Transcript processed successfully!');

        displayTranscriptReview(result);
        resetSelection();

    } catch (error) {
        showStatus(`Upload failed: ${error.message}`);
    } finally {
        uploadButton.disabled = false;
        changeButton.disabled = false;
    }
});