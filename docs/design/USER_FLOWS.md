# AI Export CRM — Key User Flows

These flows are design and QA references. They do not replace API contracts, RLS or service-level authorization.

## 1. Primary mobile lead-capture flow

```mermaid
flowchart TD
    A[Open CRM on phone] --> B[Tap Capture]
    B --> C[Take business-card photo or upload]
    C --> D[Preview, retake or continue]
    D --> E[Enter original meeting notes]
    E --> F[Save draft checkpoint]
    F --> G[Tap Organize with AI]
    G --> H{AI processing successful?}
    H -- No --> I[Show recoverable error; preserve image and notes]
    I --> G
    H -- Yes --> J[Review extracted contact and buyer requirements]
    J --> K{Possible duplicate?}
    K -- Yes --> L[Compare existing record]
    L --> M[Link interaction or continue with new record]
    K -- No --> N[Continue review]
    M --> O[Edit and approve]
    N --> O
    O --> P[Approve and save]
    P --> Q{Persistence confirmed?}
    Q -- No --> R[Keep edits; show save error]
    R --> P
    Q -- Yes --> S[Open saved contact]
    S --> T[Create task or generate email draft]
```

Design assertions: original notes are preserved; no AI result is committed without human approval; unknown fields remain unknown; duplicate candidates are never auto-merged; success appears only after backend confirmation.

## 2. Contact view and permission flow

```mermaid
flowchart TD
    A[Employee opens Contacts] --> B[Read organization contacts]
    B --> C[Open contact profile]
    C --> D{Is current user assigned to contact?}
    D -- Yes --> E[Show edit actions allowed for employee]
    D -- No --> F[Show read-only profile and owner]
    F --> G[Explain assignment restriction]
    G --> H[Optional request assignment, only if implemented]
    E --> I[Submit change]
    I --> J[Server and RLS verify permission]
    J --> K{Allowed?}
    K -- No --> L[Reject and show permission feedback]
    K -- Yes --> M[Persist; audit relevant change]
```

Managers and admins can view/edit/reassign organization contacts under their role permissions. The UI must not be treated as the security layer.

## 3. AI follow-up draft flow

```mermaid
flowchart TD
    A[Open contact or Email Drafts] --> B[Choose Generate draft]
    B --> C[Gather approved CRM facts]
    C --> D[Generate draft with AI]
    D --> E{Valid draft returned?}
    E -- No --> F[Show error; retain existing draft]
    E -- Yes --> G[Display editable subject and body]
    G --> H[Employee reviews and edits]
    H --> I[Save draft]
    I --> J{Employee sends outside CRM?}
    J -- No --> G
    J -- Yes --> K[Employee manually records Sent]
    K --> L[Employee manually records reply if received]
```

No automatic email sending, delivery tracking, open tracking or reply detection in MVP.

## 4. Manager pipeline review flow

```mermaid
flowchart TD
    A[Manager opens Pipeline] --> B[View organization pipeline]
    B --> C[Filter by owner/stage/date if supported]
    C --> D[Open deal detail]
    D --> E[Review linked contact, requirement and activity history]
    E --> F[Manually select a new stage]
    F --> G[Confirm stage change]
    G --> H[Server validates manager permission]
    H --> I{Change allowed?}
    I -- No --> J[Show permission error]
    I -- Yes --> K[Persist stage and stage-history event]
    K --> L[Refresh board and activity timeline]
```

AI does not make the stage transition.

## 5. Organization onboarding flow

```mermaid
flowchart TD
    A[Visitor selects Sign up] --> B[Create account]
    B --> C[Verify email if configured]
    C --> D[Create organization workspace]
    D --> E[Create initial admin membership]
    E --> F[Show onboarding checklist]
    F --> G[Add organization details]
    G --> H[Invite teammates or skip]
    H --> I[Open empty dashboard with Capture CTA]
```

Do not route the user into a workspace until required account/org/membership creation succeeds.
