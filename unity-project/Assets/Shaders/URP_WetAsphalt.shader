Shader "Soulbreach/URP_WetAsphalt"
{
    Properties
    {
        [MainTexture] _BaseMap ("Asphalt Albedo", 2D) = "white" {}
        [MainColor] _BaseColor ("Asphalt Color", Color) = (0.06, 0.07, 0.10, 1.0)
        _Smoothness ("Wet Smoothness", Range(0.0, 1.0)) = 0.88
        _Wetness ("Puddle Wetness", Range(0.0, 1.0)) = 0.82
        _RippleTiling ("Ripple Tiling", Range(1.0, 24.0)) = 6.0
        _RippleSpeed ("Ripple Speed", Range(0.2, 6.0)) = 1.8
        _RippleStrength ("Ripple Strength", Range(0.0, 1.0)) = 0.45
        _NeonTintA ("Neon Reflection Cyan", Color) = (0.13, 0.83, 0.93, 1.0)
        _NeonTintB ("Neon Reflection Crimson", Color) = (0.96, 0.25, 0.37, 1.0)
        _NeonIntensity ("Neon Reflection Intensity", Range(0.0, 2.5)) = 0.95
    }

    SubShader
    {
        Tags
        {
            "RenderType" = "Opaque"
            "RenderPipeline" = "UniversalPipeline"
            "Queue" = "Geometry"
        }

        LOD 200

        Pass
        {
            Name "WetAsphaltForward"
            Tags { "LightMode" = "UniversalForward" }

            Cull Back
            ZWrite On

            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_fog

            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"

            struct Attributes
            {
                float4 positionOS : POSITION;
                float3 normalOS : NORMAL;
                float2 uv : TEXCOORD0;
            };

            struct Varyings
            {
                float4 positionCS : SV_POSITION;
                float3 positionWS : TEXCOORD0;
                float3 normalWS : TEXCOORD1;
                float2 uv : TEXCOORD2;
                float fogFactor : TEXCOORD3;
            };

            TEXTURE2D(_BaseMap);
            SAMPLER(sampler_BaseMap);

            CBUFFER_START(UnityPerMaterial)
                float4 _BaseMap_ST;
                half4 _BaseColor;
                half _Smoothness;
                half _Wetness;
                half _RippleTiling;
                half _RippleSpeed;
                half _RippleStrength;
                half4 _NeonTintA;
                half4 _NeonTintB;
                half _NeonIntensity;
            CBUFFER_END

            float2 Hash22(float2 p)
            {
                float3 p3 = frac(float3(p.xyx) * float3(0.1031, 0.1030, 0.0973));
                p3 += dot(p3, p3.yzx + 33.33);
                return frac((p3.xx + p3.yz) * p3.zy);
            }

            float RainRipple(float2 p, float t)
            {
                float2 cell = floor(p);
                float2 local = frac(p) - 0.5;
                float2 rnd = Hash22(cell);
                float phase = frac(t * 0.45 + rnd.x);
                float2 centerOffset = (rnd - 0.5) * 0.45;
                float dist = length(local - centerOffset);
                float radius = phase * 0.46;
                float ringWidth = 0.06;
                float ring = 1.0 - smoothstep(0.0, ringWidth, abs(dist - radius));
                float fade = (1.0 - phase) * (1.0 - phase);
                return ring * fade;
            }

            Varyings vert(Attributes input)
            {
                Varyings output;
                VertexPositionInputs posInputs = GetVertexPositionInputs(input.positionOS.xyz);
                VertexNormalInputs normInputs = GetVertexNormalInputs(input.normalOS);

                output.positionCS = posInputs.positionCS;
                output.positionWS = posInputs.positionWS;
                output.normalWS = normInputs.normalWS;
                output.uv = TRANSFORM_TEX(input.uv, _BaseMap);
                output.fogFactor = ComputeFogFactor(posInputs.positionCS.z);
                return output;
            }

            half4 frag(Varyings input) : SV_Target
            {
                float2 worldXZ = input.positionWS.xz;
                float t = _Time.y * _RippleSpeed;

                float r1 = RainRipple(worldXZ * (_RippleTiling * 0.25), t);
                float r2 = RainRipple(worldXZ * (_RippleTiling * 0.37) + float2(7.13, 3.71), t * 1.15);
                half ripple = (half)(r1 + r2) * _RippleStrength;

                // Cheap analytical normal perturbation for mobile GPUs
                float rx = RainRipple((worldXZ + float2(0.08, 0.0)) * (_RippleTiling * 0.25), t) - r1;
                float rz = RainRipple((worldXZ + float2(0.0, 0.08)) * (_RippleTiling * 0.25), t) - r1;
                half3 normalWS = normalize((half3)input.normalWS + half3((half)rx, 0.0h, (half)rz) * (_RippleStrength * 6.0h));

                half3 viewDirWS = normalize((half3)GetWorldSpaceViewDir(input.positionWS));
                Light mainLight = GetMainLight();

                half3 texCol = SAMPLE_TEXTURE2D(_BaseMap, sampler_BaseMap, input.uv).rgb;
                half3 albedo = texCol * _BaseColor.rgb;

                // Subtle puddle variation from low-frequency world waves
                float puddleWave = sin(worldXZ.x * 0.17) * cos(worldXZ.y * 0.13) + sin((worldXZ.x + worldXZ.y) * 0.08);
                half puddleMask = saturate((half)(puddleWave * 0.5 + 0.5) * _Wetness);

                half ndl = saturate(dot(normalWS, (half3)mainLight.direction));
                half3 diffuse = albedo * ((half3)mainLight.color * ndl * 0.55h + 0.12h);

                // Blinn-Phong specular sheen
                half3 halfDir = normalize((half3)mainLight.direction + viewDirWS);
                half specPow = lerp(16.0h, 128.0h, _Smoothness * puddleMask);
                half spec = pow(saturate(dot(normalWS, halfDir)), specPow) * (0.25h + puddleMask * 0.75h);

                // Dual neon Fresnel street reflection
                half ndv = saturate(dot(normalWS, viewDirWS));
                half fresnel = pow(1.0h - ndv, 3.0h);
                half tintMix = saturate(0.5h + 0.5h * (half)sin(worldXZ.x * 0.09 + worldXZ.y * 0.05));
                half3 neonRefl = lerp(_NeonTintA.rgb, _NeonTintB.rgb, tintMix) * fresnel * puddleMask * _NeonIntensity;

                // Bright rain ring highlight
                half3 rippleHighlight = lerp(_NeonTintA.rgb, _NeonTintB.rgb, tintMix) * ripple * (0.45h + puddleMask * 0.55h);

                half3 finalRgb = diffuse + (half3)mainLight.color * spec * 0.35h + neonRefl + rippleHighlight;
                finalRgb = MixFog(finalRgb, input.fogFactor);

                return half4(finalRgb, 1.0h);
            }
            ENDHLSL
        }
    }

    Fallback "Universal Render Pipeline/Lit"
}
