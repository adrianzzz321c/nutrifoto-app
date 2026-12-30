import type { PetState } from '../domain/petState';

interface PetCompanionProps {
  pet: PetState;
}

/**
 * Kinoa — reactive SVG virtual companion.
 * Changes posture, facial expression, and visual props in real time based on hydration,
 * protein intake, and completed daily missions.
 */
export function PetCompanion({ pet }: PetCompanionProps) {
  const { mood } = pet;
  const isCelebrating = mood === 'celebrating';
  const isStrong = mood === 'strong';
  const isHydrated = mood === 'hydrated';
  const isThirsty = mood === 'thirsty';

  const bodyFill = isCelebrating
    ? '#C88A2E'
    : isHydrated
      ? '#257CA3'
      : isThirsty
        ? '#7FB4CC'
        : '#8C5532';

  const bellyFill = isCelebrating
    ? '#FDF5E6'
    : isHydrated
      ? '#E3F0F5'
      : isThirsty
        ? '#F2F7F9'
        : '#F2E8DA';

  const strokeColor = isCelebrating
    ? '#3B2418'
    : isHydrated || isThirsty
      ? '#1B5E7D'
      : '#3B2418';

  return (
    <section className="pet-card" aria-label="Compañero virtual Kinoa" data-pet-mood={mood}>
      <div
        className="pet-avatar-wrap"
        style={{ backgroundColor: pet.softBg }}
      >
        <svg viewBox="0 0 110 110" className="pet-svg" role="img" aria-label={`Kinoa está ${pet.badgeLabel}`}>
          {/* Celebration sparkles */}
          {isCelebrating && (
            <g className="pet-sparkle">
              <path d="M18 22l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#C88A2E" />
              <path d="M92 26l1.8 4 4 1.8-4 1.8-1.8 4-1.8-4-4-1.8 4-1.8z" fill="#8C5532" />
              <circle cx="24" cy="48" r="3" fill="#257CA3" />
              <circle cx="88" cy="52" r="2.8" fill="#E8C07D" />
            </g>
          )}

          {/* Ground shadow */}
          <ellipse cx="55" cy="96" rx="26" ry="6" fill="rgba(20,34,26,0.12)" />

          <g className={isCelebrating ? 'pet-celebrate' : 'pet-float'}>
            {/* Crown when celebrating */}
            {isCelebrating && (
              <path
                d="M38 24 L42 12 L55 20 L68 12 L72 24 Z"
                fill="#E8C07D"
                stroke="#3B2418"
                strokeWidth="2"
                strokeLinejoin="round"
              />
            )}

            {/* Botanical leaf sprout on head (when not crowned) */}
            {!isCelebrating && (
              <g>
                <path
                  d="M55 28 C55 20, 52 15, 48 13"
                  fill="none"
                  stroke="#3B2418"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <path
                  d="M54 20 C59 10, 72 11, 71 19 C64 25, 57 24, 54 20 Z"
                  fill={isThirsty ? '#9EB89F' : '#5E8C68'}
                  stroke="#3B2418"
                  strokeWidth="1.8"
                  transform={isThirsty ? 'rotate(24 55 22)' : undefined}
                />
              </g>
            )}

            {/* Arms */}
            {isStrong ? (
              <g>
                {/* Flexed left arm */}
                <path
                  d="M27 62 C15 62, 11 49, 19 42"
                  fill="none"
                  stroke={bodyFill}
                  strokeWidth="10"
                  strokeLinecap="round"
                />
                <circle cx="20" cy="40" r="6" fill={bodyFill} stroke={strokeColor} strokeWidth="2" />
                {/* Flexed right arm */}
                <path
                  d="M83 62 C95 62, 99 49, 91 42"
                  fill="none"
                  stroke={bodyFill}
                  strokeWidth="10"
                  strokeLinecap="round"
                />
                <circle cx="90" cy="40" r="6" fill={bodyFill} stroke={strokeColor} strokeWidth="2" />
              </g>
            ) : isCelebrating ? (
              <g>
                <path d="M27 58 L14 40" stroke={bodyFill} strokeWidth="9" strokeLinecap="round" />
                <path d="M83 58 L96 40" stroke={bodyFill} strokeWidth="9" strokeLinecap="round" />
              </g>
            ) : (
              <g>
                <path d="M28 63 L18 72" stroke={bodyFill} strokeWidth="8.5" strokeLinecap="round" />
                <path d="M82 63 L92 72" stroke={bodyFill} strokeWidth="8.5" strokeLinecap="round" />
              </g>
            )}

            {/* Body (cute rounded drop/bean) */}
            <path
              d="M55 26 C78 26, 87 46, 85 69 C83 84, 71 91, 55 91 C39 91, 27 84, 25 69 C23 46, 32 26, 55 26 Z"
              fill={bodyFill}
              stroke={strokeColor}
              strokeWidth="2.4"
            />

            {/* Soft belly patch */}
            <ellipse cx="55" cy="70" rx="19" ry="15" fill={bellyFill} opacity="0.92" />

            {/* Gloss highlight */}
            <ellipse
              cx="40"
              cy="41"
              rx="6"
              ry="10"
              fill="#FFFFFF"
              opacity="0.38"
              transform="rotate(-24 40 41)"
            />

            {/* Cheek blushes */}
            <ellipse cx="38" cy="60" rx="5" ry="3" fill="#E5A28E" opacity={isThirsty ? '0.28' : '0.68'} />
            <ellipse cx="72" cy="60" rx="5" ry="3" fill="#E5A28E" opacity={isThirsty ? '0.28' : '0.68'} />

            {/* Eyes */}
            {isCelebrating ? (
              <g fill="none" stroke="#3B2418" strokeWidth="3" strokeLinecap="round">
                <path d="M39 53 C42 48, 46 48, 49 53" />
                <path d="M61 53 C64 48, 68 48, 71 53" />
              </g>
            ) : isThirsty ? (
              <g>
                <circle cx="44" cy="52" r="4.3" fill="#3B2418" />
                <circle cx="66" cy="52" r="4.3" fill="#3B2418" />
                <circle cx="45.2" cy="50.6" r="1.4" fill="#FCF8F2" />
                <circle cx="67.2" cy="50.6" r="1.4" fill="#FCF8F2" />
                {/* Worried brows */}
                <path d="M38 45 L47 47" stroke="#3B2418" strokeWidth="2.2" strokeLinecap="round" />
                <path d="M72 45 L63 47" stroke="#3B2418" strokeWidth="2.2" strokeLinecap="round" />
              </g>
            ) : (
              <g>
                <circle cx="44" cy="52" r="4.5" fill="#3B2418" />
                <circle cx="66" cy="52" r="4.5" fill="#3B2418" />
                <circle cx="45.6" cy="50.4" r="1.6" fill="#FCF8F2" />
                <circle cx="67.6" cy="50.4" r="1.6" fill="#FCF8F2" />
                {isStrong && (
                  <>
                    <path d="M38 45 L49 47.5" stroke="#3B2418" strokeWidth="2.4" strokeLinecap="round" />
                    <path d="M72 45 L61 47.5" stroke="#3B2418" strokeWidth="2.4" strokeLinecap="round" />
                  </>
                )}
              </g>
            )}

            {/* Mouth */}
            {isThirsty ? (
              <path
                d="M49 65 Q55 61 61 65"
                fill="none"
                stroke="#3B2418"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            ) : isCelebrating ? (
              <path
                d="M46 60 Q55 72 64 60 Z"
                fill="#A63A3A"
                stroke="#3B2418"
                strokeWidth="2"
                strokeLinejoin="round"
              />
            ) : (
              <path
                d="M47 60 Q55 68 63 60"
                fill="none"
                stroke="#3B2418"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            )}

            {/* Sweat drop when thirsty */}
            {isThirsty && (
              <g className="pet-droplet-bob">
                <path
                  d="M84 30 C84 30, 91 39, 91 44 A7 7 0 0 1 77 44 C77 39, 84 30, 84 30 Z"
                  fill="#257CA3"
                  stroke="#FCF8F2"
                  strokeWidth="1.5"
                />
              </g>
            )}

            {/* Water bubble badge when hydrated */}
            {isHydrated && (
              <g className="pet-sparkle">
                <circle cx="88" cy="34" r="8" fill="#E3F0F5" stroke="#257CA3" strokeWidth="1.8" />
                <path d="M88 29 C88 29, 92 34, 92 36 A4 4 0 0 1 84 36 C84 34, 88 29, 88 29 Z" fill="#257CA3" />
              </g>
            )}

            {/* Strong lightning badge */}
            {isStrong && (
              <g className="pet-sparkle">
                <circle cx="88" cy="24" r="8" fill="#F7E8D0" stroke="#B86B1F" strokeWidth="1.6" />
                <path d="M89 19 L84.5 25 H88 L87 29 L91.5 23 H88 Z" fill="#B86B1F" />
              </g>
            )}
          </g>
        </svg>
      </div>

      <div className="pet-content">
        <div className="pet-header-row">
          <span className="pet-name">Kinoa · Tu compañero</span>
          <span
            className="pet-mood-pill"
            style={{ backgroundColor: pet.softBg, color: pet.accentColor }}
          >
            {pet.badgeLabel}
          </span>
        </div>
        <p className="pet-bubble">{pet.phrase}</p>
        <div className="pet-energy-row">
          <div className="progress-track" style={{ height: '6px' }}>
            <div
              className="progress-fill"
              style={{
                width: `${pet.energyPercent}%`,
                backgroundColor: pet.accentColor,
              }}
            />
          </div>
          <span className="pet-energy-label mono">{pet.energyPercent}% energía</span>
        </div>
      </div>
    </section>
  );
}
